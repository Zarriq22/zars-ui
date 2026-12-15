"use client";

import { createContext, useContext } from "react";

export interface FieldContextValue {
  id: string;
  invalid: boolean;
  required: boolean;
  describedBy?: string;
}

const FieldContext = createContext<FieldContextValue | null>(null);

export const FieldProvider = FieldContext.Provider;

/** null kalau komponen dipakai di luar <Field> */
export function useFieldContext(): FieldContextValue | null {
  return useContext(FieldContext);
}
