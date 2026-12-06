// Wire format for AppError.
//
// TanStack Start serializes every Error with its ShallowErrorPlugin, which
// keeps only `message`. Without this adapter the browser would lose the
// code, status, retryable flag and reference id the server worked out, and
// every failure would show up as a generic "unknown" error. Adapters
// registered on the Start instance run before that plugin.
//
// Only these five fields cross the network. Stack, cause and any other
// property stay on the server.
import { createSerializationAdapter } from "@tanstack/react-router";

import { AppError, isErrorCode, type AppErrorOptions } from "./app-error";

export interface SerializedAppError {
  message: string;
  code: string;
  status: number;
  retryable: boolean;
  correlationId: string | null;
}

export function serializeAppError(error: AppError): SerializedAppError {
  return {
    message: error.message,
    code: error.code,
    status: error.status,
    retryable: error.retryable,
    correlationId: error.correlationId ?? null,
  };
}

export function deserializeAppError(value: SerializedAppError): AppError {
  const options: AppErrorOptions = {
    status: value.status,
    retryable: value.retryable,
  };
  if (value.correlationId) options.correlationId = value.correlationId;
  const code = isErrorCode(value.code) ? value.code : "unknown";
  const error = new AppError(code === value.code ? value.message : undefined, code, options);
  // The stack would point at this deserializer, which only confuses logs.
  error.stack = `${error.name}: ${error.message}`;
  return error;
}

export const appErrorSerializationAdapter = createSerializationAdapter({
  key: "jua/app-error",
  test: (value): value is AppError => value instanceof AppError,
  toSerializable: serializeAppError,
  fromSerializable: deserializeAppError,
});
