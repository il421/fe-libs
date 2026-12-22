import { FetchApiClientBase } from "./fetch-api-client.base";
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
    options?: FetchApiClientHelperOptions
  ) {
    const request = [
      new AuthorizationMiddleware(options),
      ...(middlewares?.request ?? [])
    ];

    super(
      endpoints as unknown as FetchApiEndpointsConfig<Keys>,
      { respond: middlewares?.respond, request },
      options?.logger
    );

    // The filter throws, so it has to run last for other onRejected handlers to be called
    this.finalResponseMiddlewares = [
      new DefaultExceptionFilterMiddleware(options?.traceId, options?.logger)
    ];
  }
}
