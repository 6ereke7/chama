import { createContext, useContext } from 'react'

export const DrawerContext = createContext<() => void>(() => {})
export const useOpenBag = () => useContext(DrawerContext)
