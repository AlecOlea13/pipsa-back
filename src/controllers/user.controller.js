import User from "../models/User.js";
import bcrypt from "bcryptjs";

// El front puede mandar clienteRef como id (string) o como objeto { _id, nombre } (cuando
// se reenvía el usuario completo, p. ej. al activar/desactivar). Se normaliza a id o null.
const idCliente = (v) => (v && typeof v === "object" ? v._id : v) || null;
const POPULATE = { path: "clienteRef", select: "nombre" };
// ID del checador = TEXTO (conserva ceros). Solo se quita un apóstrofo inicial si se pegó desde el archivo.
const limpiarIdChecador = (v) => String(v ?? "").trim().replace(/^'/, "");
async function idChecadorEnUso(id, exceptoUserId) {
  if (!id) return false;
  // Si el modelo User no tiene el campo, Mongoose lo descarta en silencio y "no se guarda": se avisa claro.
  if (!User.schema.path("idChecador"))
    throw new Error("Falta agregar el campo idChecador al modelo User.js (idChecador: { type: String, trim: true })");
  const otro = await User.findOne({ idChecador: id, ...(exceptoUserId ? { _id: { $ne: exceptoUserId } } : {}) }).select("_id").lean();
  return !!otro;
}

export async function getUsers(req, res) {
  try {
    const users = await User.find().select("-password").populate(POPULATE).sort({ createdAt: -1 });
    res.json(users);
  } catch (e) {
    res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function createUser(req, res) {
  try {
    const { username, password, nombre, rol, permisos, clienteRef } = req.body;
    const idChecador = rol === "cliente" ? "" : limpiarIdChecador(req.body.idChecador);
    if (await idChecadorEnUso(idChecador))
      return res.status(409).json({ message: "Ese ID de checador ya está asignado a otro usuario" });
    if (!username || !password || !nombre || !rol)
      return res.status(400).json({ message: "Todos los campos son requeridos" });

    if (rol === "developer" && req.userRol !== "developer")
      return res.status(403).json({ message: "No tienes permiso para crear developers" });

    const cliente = rol === "cliente" ? idCliente(clienteRef) : null;
    if (rol === "cliente" && !cliente)
      return res.status(400).json({ message: "Debes seleccionar un cliente para este usuario" });

    const exists = await User.findOne({ username: username.toLowerCase() });
    if (exists) return res.status(409).json({ message: "El usuario ya existe" });

    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({
      username: username.toLowerCase(),
      password: hash,
      nombre,
      rol,
      activo: true,
      permisos: permisos ?? [],
      clienteRef: cliente,
      ...(idChecador ? { idChecador } : {}),
    });

    const obj = (await User.findById(user._id).select("-password").populate(POPULATE)).toObject();
    res.status(201).json(obj);
  } catch (e) {
    console.error("ERROR createUser:", e.message, e.stack);
    res.status(500).json({ message: String(e.message).startsWith("Falta agregar") ? e.message : "Error en el servidor", detail: e.message });
  }
}

export async function updateUser(req, res) {
  try {
    const { username, nombre, rol, activo, password, permisos, clienteRef } = req.body;
    const updates = { nombre, rol, activo };
    const quitar = {};
    // ID del checador: solo se toca si el cuerpo lo trae (así activar/desactivar no lo borra).
    if (req.body.idChecador !== undefined || rol === "cliente") {
      const idChecador = rol === "cliente" ? "" : limpiarIdChecador(req.body.idChecador);
      if (idChecador) {
        if (await idChecadorEnUso(idChecador, req.params.id))
          return res.status(409).json({ message: "Ese ID de checador ya está asignado a otro usuario" });
        updates.idChecador = idChecador;
      } else quitar.idChecador = 1;
    }

    if (username) updates.username = username.toLowerCase();
    if (password) updates.password = await bcrypt.hash(password, 12);
    if (permisos !== undefined) updates.permisos = permisos;

    // Cliente vinculado: solo aplica al rol "cliente"; para cualquier otro rol se limpia.
    if (rol === "cliente") {
      const cliente = idCliente(clienteRef);
      if (!cliente)
        return res.status(400).json({ message: "Debes seleccionar un cliente para este usuario" });
      updates.clienteRef = cliente;
    } else if (rol) {
      updates.clienteRef = null;
    }

    const user = await User.findByIdAndUpdate(req.params.id, { $set: updates, ...(Object.keys(quitar).length ? { $unset: quitar } : {}) }, { new: true })
      .select("-password").populate(POPULATE);
    if (!user) return res.status(404).json({ message: "Usuario no encontrado" });
    res.json(user);
  } catch (e) {
    res.status(500).json({ message: String(e.message).startsWith("Falta agregar") ? e.message : "Error en el servidor" });
  }
}

export async function deleteUser(req, res) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "Usuario no encontrado" });
    if (user.rol === "developer")
      return res.status(403).json({ message: "No se puede eliminar al developer" });

    await User.findByIdAndDelete(req.params.id);
    res.json({ message: "Usuario eliminado" });
  } catch (e) {
    res.status(500).json({ message: "Error en el servidor" });
  }
}