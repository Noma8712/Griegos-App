"use client";

import { useSyncExternalStore } from "react";

/** true solo en el navegador (tras hidratar). Para pantallas que dependen de la hora o de datos locales. */
export const useEnCliente = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
