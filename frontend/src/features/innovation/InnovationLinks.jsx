/* eslint-disable react-refresh/only-export-components -- shared discovery context and provider */
import { createContext, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import client from '../../core/api/apiClient';
const Context = createContext({});
export const useInnovationLinks = () => useContext(Context);
export function InnovationLinksProvider({ children }) {
  const { pathname } = useLocation();
  const [links, setLinks] = useState({});
  useEffect(() => { let active = true; client.get('/innovation/links').then(r => { if (active) setLinks(r.data.data || {}); }).catch(() => { if (active) setLinks({}); }); return () => { active = false; }; }, [pathname]);
  return <Context.Provider value={links}>{children}</Context.Provider>;
}
