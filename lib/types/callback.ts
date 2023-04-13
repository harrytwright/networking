import { Optional } from "./optional";

export type JSErrorCallback = (err?: Error) => void

export type JSCallback<T> = ((err: Optional<Error>, value?: Optional<T>) => void)
