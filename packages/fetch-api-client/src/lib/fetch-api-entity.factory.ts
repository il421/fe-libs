import { buildBody, isNativeBody } from "./utils/body.utils";
import { buildQueryString, getJoinedUrl } from "./utils/query.utils";

import { FetchApiError } from "./errors";
import {
  ACCEPT_HEADER,
  CONTENT_TYPE,
  CONTENT_TYPE_HEADER
} from "./fetch-api-client.constants";
import {
  FetchApiClientEntityConfig,
  FetchApiClientHelperMiddlewares,
  FetchApiClientRequest,
  FetchApiClientResponse,
  IFetchApiClientEntity,
  WithParams
} from "./fetch-api-helper.types";
import { HttpStatusCode } from "./http-status-code.enum";
import { IMiddleware } from "./middleware";

export class FetchApiEntityFactory implements IFetchApiClientEntity {
  constructor(
    private baseUrl: string,
    private readonly middlewares: FetchApiClientHelperMiddlewares
  ) {
    this.defaultHeaders = new Headers({
      [ACCEPT_HEADER]: CONTENT_TYPE,
      [CONTENT_TYPE_HEADER]: CONTENT_TYPE
    });
  }

  private readonly defaultHeaders: Headers;

  // Wrapped because browsers throw "Illegal invocation" when native fetch is called as a method
  protected client: typeof fetch = (input, init) => fetch(input, init);

  private applyRequestMiddlewares = (
    request: FetchApiClientRequest
  ): Promise<FetchApiClientRequest> => {
    const requests = this.middlewares?.request ?? [];

    return requests.reduce<Promise<FetchApiClientRequest>>(
      (configPromise, mw) =>
        configPromise.then(config =>
          mw.onFulfilled ? mw.onFulfilled(config) : config
        ),
      Promise.resolve(request)
    );
  };

  private applyResponseMiddleware = (
    res: FetchApiClientResponse<unknown>,
    mw: IMiddleware<FetchApiClientResponse<unknown>>
  ):
    | FetchApiClientResponse<unknown>
    | Promise<FetchApiClientResponse<unknown>> => {
    if (
      res.status >= HttpStatusCode.Ok &&
      res.status < HttpStatusCode.MultipleChoices
    ) {
      return mw.onFulfilled ? mw.onFulfilled(res) : res;
    }
    return mw.onRejected ? mw.onRejected(res) : res;
  };

  private applyResponseMiddlewares = <T>(
    response: FetchApiClientResponse<T>
  ): Promise<FetchApiClientResponse<T>> => {
    const responds = this.middlewares?.respond ?? [];
    return responds.reduce<Promise<FetchApiClientResponse<unknown>>>(
      (resPromise, mw) =>
        resPromise.then(res => this.applyResponseMiddleware(res, mw)),
      Promise.resolve(response)
    ) as Promise<FetchApiClientResponse<T>>;
  };

  private getHttpResponse = <T>(
    data: T,
    res: Response,
    req: RequestInit
  ): FetchApiClientResponse<T> => {
    return {
      data,
      status: res?.status,
      statusText: res?.statusText,
      config: this.getHttpRequest(req, res.url)
    };
  };

  private getHttpRequest = (
    req: RequestInit,
    url: string
  ): FetchApiClientRequest => {
    return { url, method: req.method, headers: req.headers };
  };

  private mapError = (
    error: Error,
    details: { status: string | number; data: unknown; url: string }
  ) => {
    const { status, data, url } = details;
    return new FetchApiError(status, error.message, data, url);
  };

  /** Reads the body as JSON, or as text if it is not JSON. Empty bodies give undefined. */
  private readBody = async (
    response: Response,
    signal?: AbortSignal | null
  ): Promise<unknown> => {
    let text: string;
    try {
      text = await response.text();
    } catch (error) {
      if (signal?.aborted) throw error;
      return undefined;
    }

    if (!text) return undefined;

    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  };

  private getBody = (data: unknown, config?: FetchApiClientEntityConfig) =>
    buildBody(data, new Headers(config?.headers).get(CONTENT_TYPE_HEADER));

  /** Calls fetch and maps network failures, but not aborts, to FetchApiError. */
  private send = async (
    url: string,
    init: RequestInit,
    errorUrl: string
  ): Promise<Response> => {
    try {
      return await this.client(url, init);
    } catch (error) {
      if (init.signal?.aborted || error instanceof FetchApiError) throw error;
      throw this.mapError(
        error instanceof Error ? error : new Error(String(error)),
        { status: HttpStatusCode.BadGateway, data: undefined, url: errorUrl }
      );
    }
  };

  private request = async <T>(
    _url: string,
    init: RequestInit
  ): Promise<FetchApiClientResponse<T>> => {
    const url = getJoinedUrl(this.baseUrl, _url);

    const headers = new Headers(this.defaultHeaders);
    const initHeaders = new Headers(init.headers);
    initHeaders?.forEach((value: string, key: string) => {
      headers.set(key, value);
    });

    // Let fetch set the Content-Type, e.g. to include the FormData boundary
    if (isNativeBody(init.body) && !initHeaders.has(CONTENT_TYPE_HEADER)) {
      headers.delete(CONTENT_TYPE_HEADER);
    }

    const processedRequest = await this.applyRequestMiddlewares({
      url,
      headers: headers,
      method: init.method
    });

    const processedInit: RequestInit = {
      ...init,
      headers: processedRequest.headers,
      method: processedRequest.method
    };

    const response = await this.send(processedRequest.url, processedInit, _url);

    const data = (await this.readBody(response, init.signal)) as T;
    const httpResponse = this.getHttpResponse<T>(data, response, processedInit);

    // Always run response middlewares (onFulfilled for 2xx, onRejected for non-2xx)
    const processedResponse = await this.applyResponseMiddlewares(httpResponse);

    // After middlewares have run, throw for non-ok responses
    if (!response.ok) {
      throw this.mapError(new Error(response.statusText || "Request failed"), {
        status: response.status,
        data: processedResponse.data,
        url: response.url
      });
    }

    return processedResponse;
  };

  public post = async <T>(
    url: string,
    data?: unknown,
    config?: FetchApiClientEntityConfig
  ) => {
    return this.request<T>(url, {
      ...config,
      body: this.getBody(data, config),
      method: "POST"
    });
  };

  public put = async <T>(
    url: string,
    data?: unknown,
    config?: FetchApiClientEntityConfig
  ) => {
    return this.request<T>(url, {
      ...config,
      body: this.getBody(data, config),
      method: "PUT"
    });
  };

  public patch = async <T>(
    url: string,
    data?: unknown,
    config?: FetchApiClientEntityConfig
  ) => {
    return this.request<T>(url, {
      ...config,
      body: this.getBody(data, config),
      method: "PATCH"
    });
  };

  public delete = async <T>(
    url: string,
    config?: FetchApiClientEntityConfig
  ) => {
    return this.request<T>(url, {
      ...config,
      method: "DELETE"
    });
  };

  public get = async <T>(
    url: string,
    config?: WithParams<FetchApiClientEntityConfig>
  ) => {
    const { params, ...restConfig } = config || {};
    return this.request<T>(`${url}${buildQueryString(params)}`, {
      ...restConfig,
      method: "GET"
    });
  };
}
