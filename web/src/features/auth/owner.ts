import { createContext, useContext } from "react";

/** Whose pages these are. */
export interface Owner {
  username: string;
  /** False while the server couldn't be asked: this is then the person this browser remembers. */
  checked: boolean;
}

export const OwnerContext = createContext<Owner | null>(null);

/** The owner from the sign-in gate, for the pages behind it. */
export function useOwner(): Owner {
  const owner = useContext(OwnerContext);
  if (owner === null) throw new Error("useOwner() needs the sign-in gate around it");
  return owner;
}
