import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { EMPTY, LEGACY_KEY, STORE_KEY, migrate } from "./migrate";

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, setState] = useState(EMPTY);
  const [ready, setReady] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    AsyncStorage.multiGet([STORE_KEY, LEGACY_KEY])
      .then((pairs) => {
        const map = Object.fromEntries(pairs);
        setState(migrate(map[STORE_KEY], map[LEGACY_KEY]));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      AsyncStorage.setItem(STORE_KEY, JSON.stringify(state)).catch(() => {});
    }, 300);
    return () => clearTimeout(timer.current);
  }, [state, ready]);

  const value = useMemo(() => ({ state, setState, ready }), [state, ready]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}
