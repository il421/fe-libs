## 0.2.1 (2026-12-23)

### 🩹 Fixes

- throw when the response body is incomplete ([#40](https://github.com/il421/fe-libs/pull/40))
- apply the authorization rules after all middlewares ([#38](https://github.com/il421/fe-libs/pull/38))

### ❤️ Thank You

- Ilya Suglobov @il421

## 0.2.0 (2026-12-22)

### 🚀 Features

- expose the response body as FetchApiError.detail ([#33](https://github.com/il421/fe-libs/pull/33))

### 🩹 Fixes

- align fetch-api-client with its README ([#37](https://github.com/il421/fe-libs/pull/37))
- restore the original error and auth header behaviour ([#36](https://github.com/il421/fe-libs/pull/36), [#32](https://github.com/il421/fe-libs/issues/32), [#28](https://github.com/il421/fe-libs/issues/28))
- stop reporting unrelated errors as 502 ([#32](https://github.com/il421/fe-libs/pull/32))
- send native and plain-text request bodies unchanged ([#29](https://github.com/il421/fe-libs/pull/29))
- let custom request headers replace the defaults ([#28](https://github.com/il421/fe-libs/pull/28))
- make fetch-api-client loadable with require and nodenext types ([#27](https://github.com/il421/fe-libs/pull/27))
- call native fetch without binding it to the client instance ([#26](https://github.com/il421/fe-libs/pull/26))

### ❤️ Thank You

- Ilya Suglobov @il421

## 0.1.2 (2026-05-05)

### 🩹 Fixes

- Fix "/n" typo in FetchApiError.getErrorDetails to use actual newline ", " ([ab50004](https://github.com/il421/fe-libs/commit/ab50004))
- Pass logger to DefaultExceptionFilterMiddleware so its log calls take effect ([3702cd2](https://github.com/il421/fe-libs/commit/3702cd2))
- Clone defaultHeaders per request to prevent headers accumulating across requests ([ffce91e](https://github.com/il421/fe-libs/commit/ffce91e))
- Fix "/n" typo in FetchApiError.getErrorDetails to use actual newline "\n" ([761bb52](https://github.com/il421/fe-libs/commit/761bb52))

### ❤️ Thank You

- il421 @il421

## 0.1.1 (2026-05-05)

### 🩹 Fixes

- Fix "/n" typo in FetchApiError.getErrorDetails to use actual newline ", " ([ab50004](https://github.com/il421/fe-libs/commit/ab50004))
- Pass logger to DefaultExceptionFilterMiddleware so its log calls take effect ([3702cd2](https://github.com/il421/fe-libs/commit/3702cd2))
- Clone defaultHeaders per request to prevent headers accumulating across requests ([ffce91e](https://github.com/il421/fe-libs/commit/ffce91e))
- Fix "/n" typo in FetchApiError.getErrorDetails to use actual newline "\n" ([761bb52](https://github.com/il421/fe-libs/commit/761bb52))

### ❤️ Thank You

- il421 @il421