import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { login as apiLogin } from '../api/endpoints.js';
import { registrarCiudadano } from '../api/cuenta.js';
import {
  clearSession,
  esSesionTemporal,
  getToken,
  getUser,
  saveSession,
  purgeExpiredSession,
  purgeTemporarySession,
  venceEn,
} from './storage.js';

const AuthContext = createContext(null);

purgeTemporarySession();
purgeExpiredSession();

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getToken());
  const [user, setUser] = useState(() => getUser());
  // Cambia cada vez que se sube o se quita la foto de perfil: el menú lateral vuelve a pedirla.
  const [versionFoto, setVersionFoto] = useState(0);
  const refrescarFotoPerfil = useCallback(() => setVersionFoto((v) => v + 1), []);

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
  // Se conserva el tipo de sesión: si se abrió sin "Recordar sesión", sigue siendo temporal.
  const actualizarSesion = useCallback((nuevoToken, nuevoUsuario) => {
    saveSession(nuevoToken, nuevoUsuario, !esSesionTemporal());
    setToken(nuevoToken);
    setUser(nuevoUsuario);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setToken(null);
    setUser(null);
  }, []);

  // Cuando el token vence se cierra la sesión: así el ciudadano no queda "con sesión" en pantalla
  // mientras el backend responde 401 a todo, y las rutas protegidas lo mandan a ingresar de nuevo.
  useEffect(() => {
    const vence = token ? venceEn(token) : null;
    if (vence === null) return undefined;
    const espera = Math.min(Math.max(vence - Date.now(), 0), 2147483647);
    const temporizador = setTimeout(logout, espera);
    return () => clearTimeout(temporizador);
  }, [token, logout]);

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
      versionFoto,
      refrescarFotoPerfil,
    }),
    [token, user, login, registrar, actualizarSesion, logout, versionFoto, refrescarFotoPerfil],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
