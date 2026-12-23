import { FetchApiClientBase } from "./fetch-api-client.base";
import { FetchApiEntityFactory } from "./fetch-api-entity.factory";
import {
  FetchApiEndpointsConfig,
  FetchApiClientHelperMiddlewares,
  FetchApiClientHelperOptions
} from "./fetch-api-helper.types";
import {
  AuthorizationMiddleware,
  DefaultExceptionFilterMiddleware
} from "./middleware";

export class FetchApiClient<
  Keys extends string = string
> extends FetchApiClientBase<Keys> {
  constructor(
    endpoints: FetchApiEndpointsConfig<Keys>,
    middlewares?: FetchApiClientHelperMiddlewares,
    private readonly options?: FetchApiClientHelperOptions
  ) {
    const request = [
      new AuthorizationMiddleware(options),
      ...(middlewares?.request ?? [])
    ];

    const respond = [
      new DefaultExceptionFilterMiddleware(options?.traceId, options?.logger),
      ...(middlewares?.respond ?? [])
    ];
    super(
      endpoints as unknown as FetchApiEndpointsConfig<Keys>,
      { respond, request },
      options?.logger
    );
  }

  protected override createEntity(
    baseURL: string,
    middlewares: FetchApiClientHelperMiddlewares
  ) {
    return new FetchApiEntityFactory(
      baseURL,
      middlewares,
      this.options?.traceId,
      this.options ?? {}
    );
  }
}
