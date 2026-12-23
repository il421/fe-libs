const PRODUCTION = "production";

export const isProduction = (): boolean => process.env.NODE_ENV === PRODUCTION;
