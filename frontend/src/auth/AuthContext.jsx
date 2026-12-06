import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { login as apiLogin } from '../api/endpoints.js';
import { registrarCiudadano } from '../api/cuenta.js';
import { clearSession, getToken, getUser, saveSession, purgeTemporarySession } from './storage.js';

const AuthContext = createContext(null);

purgeTemporarySession();

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getToken());
  const [user, setUser] = useState(() => getUser());

  const login = useCallback(async (correo, contrasena, recordar) => {
    const data = await apiLogin(correo, contrasena);
    const t = data?.token || data?.accessToken;
    if (!t) throw new Error('Respuesta inesperada del servidor.');
    const u = data.usuario || data.user || { correo };
    saveSession(t, u, recordar);
    setToken(t);
    setUser(u);
    return u;
  }, []);

  // Registro de ciudadano: el backend crea la cuenta y devuelve el token (inicia sesión de una vez).
  const registrar = useCallback(async (datos) => {
    const data = await registrarCiudadano(datos);
    saveSession(data.token, data.usuario, true);
    setToken(data.token);
    setUser(data.usuario);
    return data.usuario;
  }, []);

  // Tras editar el perfil, el backend devuelve un token nuevo con el nombre actualizado.
  const actualizarSesion = useCallback((nuevoToken, nuevoUsuario) => {
    saveSession(nuevoToken, nuevoUsuario, true);
    setToken(nuevoToken);
    setUser(nuevoUsuario);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: !!token,
      esAdmin: !!token && user?.rol === 'admin',
      esCiudadano: !!token && user?.rol === 'ciudadano',
      login,
      registrar,
      actualizarSesion,
      logout,
    }),
    [token, user, login, registrar, actualizarSesion, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
