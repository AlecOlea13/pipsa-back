import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// Sesión de 30 días; el frontend la renueva solo cuando abren la app (POST /auth/refresh).
const TOKEN_TTL = "30d";
const firmar = (user) =>
  jwt.sign(
    { id: user._id, rol: user.rol, nombre: user.nombre },
    process.env.JWT_SECRET || "changeme",
    { expiresIn: TOKEN_TTL }
  );

export async function login(req, res) {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ message: "Usuario y contraseña requeridos" });

    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) return res.status(401).json({ message: "Usuario o contraseña incorrectos" });

    if (!user.activo)
      return res.status(403).json({ message: "Tu cuenta está desactivada, contacta al administrador" });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: "Usuario o contraseña incorrectos" });

    res.json({
      token: firmar(user),
      user: {
        id:       user._id,
        username: user.username,
        nombre:   user.nombre,
        rol:      user.rol,
        permisos: user.permisos ?? [],
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error en el servidor" });
  }
}

// Renueva el token si el actual sigue vigente y el usuario sigue activo.
export async function refresh(req, res) {
  try {
    const user = await User.findById(req.userId).select("rol nombre activo");
    if (!user || !user.activo) return res.status(401).json({ message: "Cuenta no disponible" });
    res.json({ token: firmar(user) });
  } catch (e) {
    res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function profile(req, res) {
  try {
    const user = await User.findById(req.userId).select("-password");
    if (!user) return res.status(404).json({ message: "Usuario no encontrado" });
    res.json({ user });
  } catch (e) {
    res.status(500).json({ message: "Error en el servidor" });
  }
}