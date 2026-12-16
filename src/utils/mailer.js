import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

// Logo oficial — sin fondo negro, sin borde redondeado
const LOGO = `<img src="https://res.cloudinary.com/dijxgoytw/image/upload/v1790702340/LOGO_OFI_zwzayb.png"
     style="height:70px;object-fit:contain;" alt="Pipsa Montacargas" />`;

export async function sendVerificationEmail(toEmail, token) {
  const base = process.env.FRONTEND_URL || "http://localhost:5173";
  const link = `${base}/verify-email?token=${token}`;

  await transporter.sendMail({
    from: `"Lonches To-Do" <${process.env.MAIL_USER}>`,
    to: toEmail,
    subject: "Verifica tu correo 🥪",
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px;background:#151820;color:#e8eaf0;border-radius:16px;">
        <h2 style="margin:0 0 12px;color:#4f7cff;">¡Bienvenido a Lonches To-Do!</h2>
        <p style="margin:0 0 24px;color:#7a8099;">
          Haz clic en el botón para verificar tu cuenta. El enlace expira en <strong style="color:#e8eaf0;">24 horas</strong>.
        </p>
        <a href="${link}"
           style="display:inline-block;padding:12px 28px;background:#4f7cff;color:white;border-radius:8px;text-decoration:none;font-weight:700;">
          Verificar correo
        </a>
        <p style="margin:24px 0 0;font-size:12px;color:#7a8099;">
          Si no creaste una cuenta, ignora este mensaje.
        </p>
      </div>
    `,
  });
}

export async function enviarEmailCierreServicio(destinatarios, servicio) {
  const fecha = new Date(servicio.updatedAt ?? Date.now()).toLocaleDateString("es-MX", {
    day: "2-digit", month: "long", year: "numeric",
  });

  const monta   = servicio.montacargas;
  const cliente = servicio.cliente;
  const tecnico = servicio.tecnicoAsignado;
  const tipo    = servicio.tipoServicio;
  const orden   = servicio.ordenRefaccion;

  let tiempoTexto = null;
  if (servicio.horaInicio && servicio.horaFin) {
    const minutos = Math.round((new Date(servicio.horaFin).getTime() - new Date(servicio.horaInicio).getTime()) / 60000);
    const horas = Math.floor(minutos / 60);
    const mins  = minutos % 60;
    tiempoTexto = horas > 0 ? `${horas}h ${mins}min` : `${mins} min`;
  }

  const refaccionesHtml = orden?.items?.filter(i => i.cantidadSurtida > 0).map(i =>
    `<tr>
      <td style="padding:6px 12px;border-bottom:1px solid #2a2d3a;">${i.cantidadSurtida} ${i.refaccion?.unidad ?? ""}</td>
      <td style="padding:6px 12px;border-bottom:1px solid #2a2d3a;">${i.refaccion?.nombre ?? ""}</td>
    </tr>`
  ).join("") ?? "";

  const html = `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F4F5F7;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F5F7;padding:32px 0;">
  <tr><td align="center">
    <table width="640" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">

      <!-- Encabezado con logo -->
      <tr>
        <td style="background:#ffffff;padding:28px 40px 20px;border-bottom:3px solid #F5B800;text-align:center;">
          <img src="https://res.cloudinary.com/dijxgoytw/image/upload/v1790702340/LOGO_OFI_zwzayb.png"
               alt="Pipsa Montacargas" style="height:64px;width:auto;display:block;margin:0 auto;" />
        </td>
      </tr>

      <!-- Título -->
      <tr>
        <td style="padding:32px 40px 8px;text-align:center;">
          <p style="margin:0;font-size:22px;font-weight:700;color:#1a1a1a;letter-spacing:-0.3px;">
            Servicio finalizado
          </p>
          <p style="margin:10px 0 0;font-size:14px;color:#555555;line-height:1.6;">
            El siguiente servicio ha sido concluido satisfactoriamente el <strong style="color:#1a1a1a;">${fecha}</strong>.
          </p>
        </td>
      </tr>

      <!-- Tarjeta de datos -->
      <tr>
        <td style="padding:20px 40px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0"
                 style="background:#F8F9FB;border-radius:6px;border:1px solid #E4E6EA;overflow:hidden;">
            <tr style="background:#F5B800;">
              <td colspan="2" style="padding:10px 20px;">
                <p style="margin:0;font-size:13px;font-weight:700;color:#1a1a1a;text-transform:uppercase;letter-spacing:0.08em;">
                  Datos del servicio
                </p>
              </td>
            </tr>
            ${[
              ["Folio",              servicio.folio],
              ["Equipo",            monta ? `${monta.numeroEconomico ?? ""} — ${monta.marca ?? ""} ${monta.modelo ?? ""}`.trim() : null],
              ["Cliente",           cliente?.nombre],
              ["Tipo de servicio",  tipo?.nombre],
              ["Fecha de cierre",   fecha],
              ["Técnico",           tecnico?.nombre],
              ["Horómetro cierre",  servicio.horometroCierre != null ? `${servicio.horometroCierre} hrs` : null],
              tiempoTexto ? ["Tiempo empleado", tiempoTexto] : null,
            ].filter(Boolean).map(([label, value], i) => value ? `
            <tr style="background:${i % 2 === 0 ? "#ffffff" : "#F8F9FB"};">
              <td style="padding:10px 20px;font-size:13px;color:#777;width:44%;border-bottom:1px solid #E4E6EA;">${label}</td>
              <td style="padding:10px 20px;font-size:13px;color:#1a1a1a;font-weight:600;border-bottom:1px solid #E4E6EA;">${value}</td>
            </tr>` : "").join("")}
          </table>
        </td>
      </tr>

      <!-- Problema y trabajos realizados -->
      ${servicio.problema ? `
      <tr>
        <td style="padding:0 40px 8px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0"
                 style="background:#F8F9FB;border-radius:6px;border:1px solid #E4E6EA;">
            <tr>
              <td style="padding:10px 20px;border-bottom:1px solid #E4E6EA;">
                <p style="margin:0;font-size:12px;font-weight:700;color:#777;text-transform:uppercase;letter-spacing:0.06em;">Falla reportada</p>
              </td>
            </tr>
            <tr>
              <td style="padding:12px 20px;font-size:13px;color:#333;line-height:1.6;">${servicio.problema}</td>
            </tr>
          </table>
        </td>
      </tr>` : ""}

      ${servicio.notasCierre ? `
      <tr>
        <td style="padding:0 40px 8px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0"
                 style="background:#F8F9FB;border-radius:6px;border:1px solid #E4E6EA;">
            <tr>
              <td style="padding:10px 20px;border-bottom:1px solid #E4E6EA;">
                <p style="margin:0;font-size:12px;font-weight:700;color:#777;text-transform:uppercase;letter-spacing:0.06em;">Trabajos realizados</p>
              </td>
            </tr>
            <tr>
              <td style="padding:12px 20px;font-size:13px;color:#333;line-height:1.6;">${servicio.notasCierre}</td>
            </tr>
          </table>
        </td>
      </tr>` : ""}

      <!-- Nota de hoja de servicio -->
      <tr>
        <td style="padding:8px 40px 24px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0"
                 style="background:#FFF8E1;border-radius:6px;border:1px solid #F5D67A;">
            <tr>
              <td style="padding:14px 20px;">
                <p style="margin:0;font-size:13px;color:#7A5900;line-height:1.6;">
                  La hoja de servicio completa está disponible en el sistema de Control Pipsa.
                  Si requiere una copia en PDF, por favor comuníquese con su asesor de servicio.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- Cierre -->
      <tr>
        <td style="padding:0 40px 32px;text-align:center;">
          <p style="margin:0;font-size:15px;font-weight:600;color:#1a1a1a;">
            Gracias por confiar en Pipsa Montacargas.
          </p>
        </td>
      </tr>

      <!-- Pie -->
      <tr>
        <td style="background:#F4F5F7;padding:20px 40px;text-align:center;border-top:1px solid #E4E6EA;">
          <p style="margin:0 0 4px;font-size:12px;font-weight:700;color:#555;text-transform:uppercase;letter-spacing:0.1em;">
            Renta &nbsp;&middot;&nbsp; Venta &nbsp;&middot;&nbsp; Mantenimiento
          </p>
          <p style="margin:0;font-size:11px;color:#999;line-height:1.7;">
            Bahías de Huatulco No. 99, Parques de Santa María, Tlaquepaque, Jal. 45609<br>
            Tel. 33 3856 8329 &nbsp;|&nbsp; pipsamontacargas@hotmail.com &nbsp;|&nbsp; www.pipsamontacargas.com
          </p>
          <p style="margin:8px 0 0;font-size:10px;color:#bbb;">Mensaje automático, por favor no responder.</p>
        </td>
      </tr>

    </table>
  </td></tr>
</table>
</body>
</html>
  `;

  for (const dest of destinatarios) {
    await transporter.sendMail({
      from: `"Control Pipsa" <${process.env.MAIL_USER}>`,
      to: dest.email,
      subject: `✅ Servicio cerrado — ${servicio.folio} | ${monta?.numeroEconomico ?? ""} ${monta?.marca ?? ""}`,
      html,
    });
  }
}

export async function enviarEmailPago({
  tipo, proveedor, total, fechaPago, comprobante, emailProveedor, folio,
  esParcial = false, totalFactura = 0, totalPagado = 0, pendiente = 0,
}) {
  const fecha = fechaPago
    ? new Date(fechaPago).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" })
    : "—";

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;background:#0a0c10;color:#e8eaf0;border-radius:12px;overflow:hidden">
      <div style="background:#111318;padding:24px;border-bottom:2px solid ${esParcial ? "#f59e0b" : "#22c55e"}">
        ${LOGO}
        <h2 style="margin:12px 0 0;font-size:1.1rem;color:${esParcial ? "#f59e0b" : "#22c55e"}">
          ${esParcial ? "🔶 Pago parcial registrado" : "✅ Pago registrado"}
        </h2>
      </div>
      <div style="padding:24px">
        <p style="margin:0 0 16px;font-size:0.95rem">
          ${esParcial
            ? `Se registró un <strong>pago parcial</strong> de gasto <strong>${tipo}</strong>:`
            : `Se registró un pago de gasto <strong>${tipo}</strong>:`
          }
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:0.9rem">
          <tr><td style="padding:8px 0;color:#7a8099">Proveedor / Concepto</td><td style="padding:8px 0;font-weight:600">${proveedor}</td></tr>
          ${folio ? `<tr><td style="padding:8px 0;color:#7a8099">No. Factura</td><td style="padding:8px 0;font-weight:600;color:#f59e0b">${folio}</td></tr>` : ""}
          <tr><td style="padding:8px 0;color:#7a8099">Monto pagado</td><td style="padding:8px 0;font-weight:700;color:#22c55e">$${Number(total).toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td></tr>
          ${esParcial ? `
          <tr style="background:rgba(245,158,11,0.06)">
            <td style="padding:8px 0;color:#7a8099">Total factura</td>
            <td style="padding:8px 0;font-weight:600">$${Number(totalFactura).toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td>
          </tr>
          <tr style="background:rgba(245,158,11,0.06)">
            <td style="padding:8px 0;color:#7a8099">Total pagado</td>
            <td style="padding:8px 0;font-weight:600;color:#22c55e">$${Number(totalPagado).toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td>
          </tr>
          <tr style="background:rgba(245,158,11,0.06)">
            <td style="padding:8px 0;color:#7a8099;font-weight:700">Pendiente por pagar</td>
            <td style="padding:8px 0;font-weight:700;color:#f59e0b;font-size:1rem">$${Number(pendiente).toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td>
          </tr>` : ""}
          <tr><td style="padding:8px 0;color:#7a8099">Fecha de pago</td><td style="padding:8px 0">${fecha}</td></tr>
          ${comprobante ? `<tr><td style="padding:8px 0;color:#7a8099">Comprobante</td><td style="padding:8px 0"><span style="color:#22c55e">✅ Adjunto en este correo</span></td></tr>` : ""}
        </table>
      </div>
      <div style="padding:16px 24px;background:#111318;font-size:0.78rem;color:#7a8099">
        Control Pipsa — Equipos Industriales y Montacargas de Guadalajara
      </div>
    </div>`;

  const attachments = [];
  if (comprobante) {
    try {
      const [header, base64Data] = comprobante.split(",");
      const mimeType = header.match(/data:([^;]+);/)?.[1] ?? "application/octet-stream";
      const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
      attachments.push({
        filename:    `comprobante_${proveedor.replace(/\s+/g, "_").slice(0, 30)}.${ext}`,
        content:     base64Data,
        encoding:    "base64",
        contentType: mimeType,
      });
    } catch (e) {
      console.error("Error procesando adjunto:", e.message);
    }
  }

  const subject = esParcial
    ? `🔶 Pago parcial — ${folio ? folio + " | " : ""}${proveedor}`
    : folio
      ? `✅ Pago registrado — ${folio} | ${proveedor}`
      : `✅ Pago registrado — ${proveedor}`;

  await transporter.sendMail({
    from: `"Control Pipsa" <${process.env.MAIL_USER}>`,
    to: "admin@pipsamontacargas.com",
    subject, html, attachments,
  });

  if (emailProveedor && emailProveedor !== "admin@pipsamontacargas.com") {
    await transporter.sendMail({
      from: `"Control Pipsa" <${process.env.MAIL_USER}>`,
      to: emailProveedor,
      subject, html, attachments,
    });
  }
}

export async function enviarEmailPagoMultiple({ proveedor, facturas, totalGeneral, fechaPago, comprobante, emailProveedor }) {
  const fecha = fechaPago
    ? new Date(fechaPago).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" })
    : "—";

  const facturasHtml = facturas.map(f => `
    <tr>
      <td style="padding:8px 12px;border-bottom:1px solid #1a1d27;color:#f59e0b;font-weight:600">${f.folio ?? "—"}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #1a1d27;text-align:right;color:#22c55e;font-weight:600">
        $${Number(f.total).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
      </td>
    </tr>`
  ).join("");

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;background:#0a0c10;color:#e8eaf0;border-radius:12px;overflow:hidden">
      <div style="background:#111318;padding:24px;border-bottom:2px solid #f59e0b">
        ${LOGO}
        <h2 style="margin:12px 0 0;font-size:1.1rem;color:#f59e0b">Pago múltiple registrado</h2>
      </div>
      <div style="padding:24px">
        <p style="margin:0 0 16px;font-size:0.95rem">
          Se registró el pago de <strong>${facturas.length} factura${facturas.length !== 1 ? "s" : ""}</strong> del proveedor <strong>${proveedor}</strong>:
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:0.9rem;background:#111318;border-radius:8px;overflow:hidden;margin-bottom:16px">
          <thead>
            <tr style="background:#1a1d27">
              <th style="padding:10px 12px;text-align:left;font-size:0.78rem;color:#7a8099;text-transform:uppercase;letter-spacing:.05em">No. Factura</th>
              <th style="padding:10px 12px;text-align:right;font-size:0.78rem;color:#7a8099;text-transform:uppercase;letter-spacing:.05em">Importe</th>
            </tr>
          </thead>
          <tbody>
            ${facturasHtml}
            <tr style="background:#1a1d27">
              <td style="padding:10px 12px;font-weight:700;color:#fff">TOTAL PAGADO</td>
              <td style="padding:10px 12px;text-align:right;font-weight:700;font-size:1rem;color:#22c55e">
                $${Number(totalGeneral).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
              </td>
            </tr>
          </tbody>
        </table>
        <table style="width:100%;border-collapse:collapse;font-size:0.9rem">
          <tr><td style="padding:8px 0;color:#7a8099">Fecha de pago</td><td style="padding:8px 0">${fecha}</td></tr>
          ${comprobante ? `<tr><td style="padding:8px 0;color:#7a8099">Comprobante</td><td style="padding:8px 0"><span style="color:#22c55e">✅ Adjunto en este correo</span></td></tr>` : ""}
        </table>
      </div>
      <div style="padding:16px 24px;background:#111318;font-size:0.78rem;color:#7a8099">
        Control Pipsa — Equipos Industriales y Montacargas de Guadalajara
      </div>
    </div>`;

  const attachments = [];
  if (comprobante) {
    try {
      const [header, base64Data] = comprobante.split(",");
      const mimeType = header.match(/data:([^;]+);/)?.[1] ?? "application/octet-stream";
      const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
      attachments.push({
        filename:    `comprobante_${proveedor.replace(/\s+/g, "_").slice(0, 30)}.${ext}`,
        content:     base64Data,
        encoding:    "base64",
        contentType: mimeType,
      });
    } catch (e) {
      console.error("Error procesando adjunto:", e.message);
    }
  }

  const subject = `✅ Pago múltiple — ${facturas.length} facturas | ${proveedor}`;
  await transporter.sendMail({ from: `"Control Pipsa" <${process.env.MAIL_USER}>`, to: "admin@pipsamontacargas.com", subject, html, attachments });
  if (emailProveedor && emailProveedor !== "admin@pipsamontacargas.com") {
    await transporter.sendMail({ from: `"Control Pipsa" <${process.env.MAIL_USER}>`, to: emailProveedor, subject, html, attachments });
  }
}

export async function enviarEmailCobro({
  cliente, folio, total, fechaPago, complemento,
  esParcial = false, totalFactura = 0, montoPagado = 0, pendiente = 0,
}) {
  const fecha = fechaPago
    ? new Date(fechaPago).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" })
    : "—";

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;background:#0a0c10;color:#e8eaf0;border-radius:12px;overflow:hidden">
      <div style="background:#111318;padding:24px;border-bottom:2px solid ${esParcial ? "#f59e0b" : "#22c55e"}">
        ${LOGO}
        <h2 style="margin:12px 0 0;font-size:1.1rem;color:${esParcial ? "#f59e0b" : "#22c55e"}">
          ${esParcial ? "🔶 Pago parcial registrado" : "✅ Cobro registrado"}
        </h2>
      </div>
      <div style="padding:24px">
        <p style="margin:0 0 16px;font-size:0.95rem">
          ${esParcial
            ? "Se registró un <strong>pago parcial</strong> de la siguiente factura:"
            : "Se registró el cobro de la siguiente factura:"
          }
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:0.9rem">
          <tr><td style="padding:8px 0;color:#7a8099">Cliente</td><td style="padding:8px 0;font-weight:600">${cliente}</td></tr>
          <tr><td style="padding:8px 0;color:#7a8099">Folio factura</td><td style="padding:8px 0;font-weight:600">${folio}</td></tr>
          <tr>
            <td style="padding:8px 0;color:#7a8099">${esParcial ? "Monto pagado" : "Total cobrado"}</td>
            <td style="padding:8px 0;font-weight:700;color:#22c55e">$${Number(total).toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td>
          </tr>
          ${esParcial ? `
          <tr style="background:rgba(245,158,11,0.06)">
            <td style="padding:8px 0;color:#7a8099">Total factura</td>
            <td style="padding:8px 0;font-weight:600">$${Number(totalFactura).toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td>
          </tr>
          <tr style="background:rgba(245,158,11,0.06)">
            <td style="padding:8px 0;color:#7a8099">Total pagado acumulado</td>
            <td style="padding:8px 0;font-weight:600;color:#22c55e">$${Number(montoPagado).toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td>
          </tr>
          <tr style="background:rgba(245,158,11,0.06)">
            <td style="padding:8px 0;color:#7a8099;font-weight:700">Pendiente por cobrar</td>
            <td style="padding:8px 0;font-weight:700;color:#f59e0b;font-size:1rem">$${Number(pendiente).toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td>
          </tr>` : ""}
          <tr><td style="padding:8px 0;color:#7a8099">Fecha de cobro</td><td style="padding:8px 0">${fecha}</td></tr>
          ${complemento ? `<tr><td style="padding:8px 0;color:#7a8099">Complemento</td><td style="padding:8px 0"><span style="color:#22c55e">✅ Adjunto en este correo</span></td></tr>` : ""}
        </table>
      </div>
      <div style="padding:16px 24px;background:#111318;font-size:0.78rem;color:#7a8099">
        Control Pipsa — Equipos Industriales y Montacargas de Guadalajara
      </div>
    </div>`;

  const attachments = [];
  if (complemento) {
    try {
      const [header, base64Data] = complemento.split(",");
      const mimeType = header.match(/data:([^;]+);/)?.[1] ?? "application/octet-stream";
      const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
      attachments.push({ filename: `complemento_${folio}.${ext}`, content: base64Data, encoding: "base64", contentType: mimeType });
    } catch (e) {
      console.error("Error procesando adjunto:", e.message);
    }
  }

  await transporter.sendMail({
    from: `"Control Pipsa" <${process.env.MAIL_USER}>`,
    to: "admin@pipsamontacargas.com",
    subject: esParcial ? `🔶 Pago parcial — ${folio} | ${cliente}` : `💰 Cobro registrado — ${folio} | ${cliente}`,
    html, attachments,
  });
}

export async function enviarEmailPausaServicio(destinatarios, servicio, razon) {
  const ahora = new Date();
  const fecha = ahora.toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Mexico_City" });
  const hora  = ahora.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" });

  const monta   = servicio.montacargas;
  const cliente = servicio.cliente;
  const tecnico = servicio.tecnicoAsignado;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#0f1117;color:#e8eaf0;border-radius:12px;overflow:hidden;">
      <div style="background:#1a1d27;padding:24px 32px;border-bottom:3px solid #f59e0b;display:flex;align-items:center;gap:16px;">
        ${LOGO}
        <div>
          <p style="margin:0;font-size:18px;font-weight:700;color:#fff;">⏸️ Servicio Pausado</p>
          <p style="margin:0;font-size:13px;color:#f59e0b;">Control Pipsa — Notificación automática</p>
        </div>
      </div>
      <div style="padding:28px 32px;">
        <p style="margin:0 0 20px;font-size:14px;color:#aab0c6;">
          El siguiente servicio fue <strong style="color:#f59e0b;">pausado</strong> el <strong style="color:#fff;">${fecha}</strong> a las <strong style="color:#fff;">${hora}</strong>.
        </p>
        <div style="display:flex;gap:12px;margin-bottom:20px;">
          <div style="flex:1;background:#1a1d27;border-radius:8px;padding:14px 18px;border:1px solid #2a2d3a;">
            <p style="margin:0 0 4px;font-size:11px;color:#7a8099;text-transform:uppercase;letter-spacing:.06em;">Folio</p>
            <p style="margin:0;font-size:20px;font-weight:700;color:#f59e0b;">${servicio.folio}</p>
          </div>
          <div style="flex:1;background:#1a1d27;border-radius:8px;padding:14px 18px;border:1px solid #2a2d3a;">
            <p style="margin:0 0 4px;font-size:11px;color:#7a8099;text-transform:uppercase;letter-spacing:.06em;">Técnico</p>
            <p style="margin:0;font-size:15px;font-weight:600;color:#fff;">${tecnico?.nombre ?? "Sin asignar"}</p>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;background:#1a1d27;border-radius:8px;overflow:hidden;border:1px solid #2a2d3a;">
          <thead><tr style="background:#222537;"><th colspan="2" style="padding:10px 16px;text-align:left;font-size:11px;color:#7a8099;text-transform:uppercase;letter-spacing:.06em;">Datos del equipo y cliente</th></tr></thead>
          <tbody>
            <tr><td style="padding:8px 16px;color:#7a8099;font-size:13px;width:140px;">Equipo</td><td style="padding:8px 16px;color:#fff;font-size:13px;font-weight:600;">${monta?.numeroEconomico ?? "—"} — ${monta?.marca ?? ""} ${monta?.modelo ?? ""}</td></tr>
            <tr style="background:#222537;"><td style="padding:8px 16px;color:#7a8099;font-size:13px;">Cliente</td><td style="padding:8px 16px;color:#fff;font-size:13px;">${cliente?.nombre ?? "Sin cliente"}</td></tr>
          </tbody>
        </table>
        <div style="background:#1a1d27;border-radius:8px;padding:14px 18px;border:1.5px solid #f59e0b;margin-bottom:20px;">
          <p style="margin:0 0 6px;font-size:11px;color:#f59e0b;text-transform:uppercase;letter-spacing:.06em;">⏸️ Razón de la pausa</p>
          <p style="margin:0;font-size:14px;color:#fff;">${razon}</p>
        </div>
        <div style="background:#1a1d27;border-radius:8px;padding:14px 18px;border:1px solid #2a2d3a;">
          <p style="margin:0 0 6px;font-size:11px;color:#7a8099;text-transform:uppercase;letter-spacing:.06em;">Problema original</p>
          <p style="margin:0;font-size:14px;color:#fff;">${servicio.problema ?? "—"}</p>
        </div>
      </div>
      <div style="background:#1a1d27;padding:16px 32px;text-align:center;border-top:1px solid #2a2d3a;">
        <p style="margin:0;font-size:12px;color:#7a8099;">Control Pipsa — Sistema de Gestión de Flota</p>
        <p style="margin:4px 0 0;font-size:11px;color:#4a5068;">Este es un mensaje automático, no responder.</p>
      </div>
    </div>
  `;

  for (const dest of destinatarios) {
    await transporter.sendMail({
      from: `"Control Pipsa" <${process.env.MAIL_USER}>`,
      to: dest.email,
      subject: `⏸️ Servicio pausado — ${servicio.folio} | ${monta?.numeroEconomico ?? ""} ${monta?.marca ?? ""}`,
      html,
    });
  }
}

export async function enviarEmailCobroMultiple({ cliente, facturas, totalGeneral, fechaPago }) {
  const fecha = fechaPago
    ? new Date(fechaPago).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" })
    : "—";

  const facturasHtml = facturas.map(f => `
    <tr>
      <td style="padding:8px 12px;border-bottom:1px solid #1a1d27;color:#f59e0b;font-weight:600">${f.folio ?? "—"}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #1a1d27;text-align:right;color:#22c55e;font-weight:600">
        $${Number(f.total).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
      </td>
    </tr>`
  ).join("");

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;background:#0a0c10;color:#e8eaf0;border-radius:12px;overflow:hidden">
      <div style="background:#111318;padding:24px;border-bottom:2px solid #f59e0b">
        ${LOGO}
        <h2 style="margin:12px 0 0;font-size:1.1rem;color:#f59e0b">Cobro múltiple registrado</h2>
      </div>
      <div style="padding:24px">
        <p style="margin:0 0 16px;font-size:0.95rem">
          Se registró el cobro de <strong>${facturas.length} factura${facturas.length !== 1 ? "s" : ""}</strong> del cliente <strong>${cliente}</strong>:
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:0.9rem;background:#111318;border-radius:8px;overflow:hidden;margin-bottom:16px">
          <thead><tr style="background:#1a1d27"><th style="padding:10px 12px;text-align:left;font-size:0.78rem;color:#7a8099;text-transform:uppercase;letter-spacing:.05em">Folio factura</th><th style="padding:10px 12px;text-align:right;font-size:0.78rem;color:#7a8099;text-transform:uppercase;letter-spacing:.05em">Importe</th></tr></thead>
          <tbody>
            ${facturasHtml}
            <tr style="background:#1a1d27"><td style="padding:10px 12px;font-weight:700;color:#fff">TOTAL COBRADO</td><td style="padding:10px 12px;text-align:right;font-weight:700;font-size:1rem;color:#22c55e">$${Number(totalGeneral).toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td></tr>
          </tbody>
        </table>
        <table style="width:100%;border-collapse:collapse;font-size:0.9rem">
          <tr><td style="padding:8px 0;color:#7a8099">Fecha de cobro</td><td style="padding:8px 0">${fecha}</td></tr>
        </table>
      </div>
      <div style="padding:16px 24px;background:#111318;font-size:0.78rem;color:#7a8099">
        Control Pipsa — Equipos Industriales y Montacargas de Guadalajara
      </div>
    </div>`;

  await transporter.sendMail({
    from: `"Control Pipsa" <${process.env.MAIL_USER}>`,
    to: "admin@pipsamontacargas.com",
    subject: `💰 Cobro múltiple — ${facturas.length} facturas | ${cliente}`,
    html,
  });
}

// ── Encuestas: correos en estilo claro (mismo diseño que "Servicio finalizado") ──
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LOGO_CLARO = "https://res.cloudinary.com/dijxgoytw/image/upload/v1790702340/LOGO_OFI_zwzayb.png";

function marcoCorreo(contenido) {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F4F5F7;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F5F7;padding:32px 0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
      <tr>
        <td style="background:#ffffff;padding:26px 40px 18px;border-bottom:3px solid #F5B800;text-align:center;">
          <img src="${LOGO_CLARO}" alt="Pipsa Montacargas" style="height:64px;width:auto;display:block;margin:0 auto;" />
        </td>
      </tr>
      ${contenido}
      <tr>
        <td style="background:#F4F5F7;padding:20px 40px;text-align:center;border-top:1px solid #E4E6EA;">
          <p style="margin:0 0 4px;font-size:12px;font-weight:700;color:#555;text-transform:uppercase;letter-spacing:0.1em;">Renta &nbsp;&middot;&nbsp; Venta &nbsp;&middot;&nbsp; Mantenimiento</p>
          <p style="margin:0;font-size:11px;color:#999;line-height:1.7;">
            Bahías de Huatulco No. 99, Parques de Santa María, Tlaquepaque, Jal. 45609<br>
            Tel. 33 3856 8329 &nbsp;|&nbsp; pipsamontacargas@hotmail.com &nbsp;|&nbsp; www.pipsamontacargas.com
          </p>
          <p style="margin:8px 0 0;font-size:10px;color:#bbb;">Mensaje automático, por favor no responder.</p>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

/** servicio: { folio, problema } para encuestas por servicio · { general: true, periodo } para encuestas generales */
export async function enviarEmailEncuesta(destinatario, servicio, linkEncuesta) {
  const general = servicio?.general === true;
  const nombre = esc(destinatario?.nombre ?? "");

  const tarjeta = general
    ? `<tr><td style="padding:0 40px 8px;">
         <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FFF8E1;border-radius:6px;border:1px solid #F5D67A;">
           <tr><td style="padding:14px 20px;">
             <p style="margin:0;font-size:12px;font-weight:700;color:#7A5900;text-transform:uppercase;letter-spacing:0.06em;">Encuesta de satisfacción${servicio.periodo ? ` · ${esc(servicio.periodo)}` : ""}</p>
             <p style="margin:6px 0 0;font-size:13px;color:#7A5900;line-height:1.6;">Queremos saber cómo ha sido tu experiencia con nuestro servicio en general.</p>
           </td></tr>
         </table></td></tr>`
    : `<tr><td style="padding:0 40px 8px;">
         <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F8F9FB;border-radius:6px;border:1px solid #E4E6EA;overflow:hidden;">
           <tr style="background:#F5B800;"><td style="padding:10px 20px;"><p style="margin:0;font-size:13px;font-weight:700;color:#1a1a1a;text-transform:uppercase;letter-spacing:0.08em;">Datos del servicio</p></td></tr>
           <tr><td style="padding:12px 20px;font-size:13px;color:#777;">Folio<br><span style="font-size:20px;font-weight:700;color:#1a1a1a;">${esc(servicio?.folio)}</span></td></tr>
           ${servicio?.problema ? `<tr><td style="padding:0 20px 14px;font-size:13px;color:#333;line-height:1.6;">${esc(servicio.problema)}</td></tr>` : ""}
         </table></td></tr>`;

  const html = marcoCorreo(`
      <tr>
        <td style="padding:30px 40px 8px;text-align:center;">
          <p style="margin:0;font-size:22px;font-weight:700;color:#1a1a1a;letter-spacing:-0.3px;">Tu opinión nos importa</p>
          <p style="margin:10px 0 0;font-size:14px;color:#555555;line-height:1.6;">
            Hola <strong style="color:#1a1a1a;">${nombre}</strong>, ${general ? "nos gustaría conocer tu opinión para seguir mejorando." : "hemos concluido el servicio solicitado y nos gustaría conocer tu opinión para seguir mejorando."}
          </p>
        </td>
      </tr>
      <tr><td style="padding:16px 0 0;"></td></tr>
      ${tarjeta}
      <tr>
        <td style="padding:20px 40px 8px;text-align:center;">
          <p style="margin:0 0 20px;font-size:13px;color:#555;">La encuesta solo toma <strong style="color:#1a1a1a;">2 minutos</strong> y tu respuesta es completamente confidencial.</p>
          <a href="${esc(linkEncuesta)}" style="display:inline-block;background:#F5B800;color:#1a1a1a;text-decoration:none;padding:14px 38px;border-radius:8px;font-size:15px;font-weight:700;">Responder encuesta →</a>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 40px 30px;text-align:center;">
          <p style="margin:0;font-size:11px;color:#999;line-height:1.6;">Si el botón no funciona, copia este link en tu navegador:<br>
            <a href="${esc(linkEncuesta)}" style="color:#B58500;word-break:break-all;">${esc(linkEncuesta)}</a></p>
          <p style="margin:18px 0 0;font-size:15px;font-weight:600;color:#1a1a1a;">Gracias por confiar en Pipsa Montacargas.</p>
        </td>
      </tr>`);

  await transporter.sendMail({
    from: `"Pipsa Montacargas" <${process.env.MAIL_USER}>`,
    to: destinatario.email,
    subject: general ? "¿Cómo ha sido tu experiencia con Pipsa Montacargas?" : `¿Cómo fue tu experiencia? — Servicio ${servicio?.folio ?? ""}`,
    html,
  });
}

export async function enviarEmailNotificacionEncuesta(destinatario, encuesta) {
  const general = encuesta.tipo === "general";
  const estrellas = (n) => "★".repeat(n || 0) + "☆".repeat(5 - (n || 0));
  const labelOpcion = { si: "Sí", no: "No", parcialmente: "Parcialmente" };
  const colorOpc = (v) => (v === "si" ? "#16a34a" : v === "no" ? "#dc2626" : "#d97706");
  const cliente = esc(encuesta.cliente?.nombre ?? "Cliente");
  const referencia = general ? `Encuesta general${encuesta.periodo ? ` · ${esc(encuesta.periodo)}` : ""}` : `Servicio ${esc(encuesta.servicio?.folio ?? "S/F")}`;
  const base = process.env.FRONTEND_URL || "https://last-to-do-u9vd.vercel.app";

  const filaEstrellas = (i, etiqueta, n, fondo) => `
    <tr style="background:${fondo};"><td style="padding:10px 20px;font-size:13px;color:#777;width:56%;border-bottom:1px solid #E4E6EA;">${i}. ${etiqueta}</td>
    <td style="padding:10px 20px;font-size:16px;color:#F5B800;border-bottom:1px solid #E4E6EA;white-space:nowrap;">${estrellas(n)} <span style="font-size:12px;color:#999;">(${n ?? "—"}/5)</span></td></tr>`;
  const filaOpcion = (i, etiqueta, v, fondo) => `
    <tr style="background:${fondo};"><td style="padding:10px 20px;font-size:13px;color:#777;border-bottom:1px solid #E4E6EA;">${i}. ${etiqueta}</td>
    <td style="padding:10px 20px;font-size:13px;font-weight:700;color:${colorOpc(v)};border-bottom:1px solid #E4E6EA;">${labelOpcion[v] ?? "—"}</td></tr>`;

  const html = marcoCorreo(`
      <tr>
        <td style="padding:30px 40px 8px;text-align:center;">
          <p style="margin:0;font-size:22px;font-weight:700;color:#1a1a1a;letter-spacing:-0.3px;">Nueva encuesta respondida</p>
          <p style="margin:10px 0 0;font-size:14px;color:#555555;line-height:1.6;"><strong style="color:#1a1a1a;">${cliente}</strong> &nbsp;·&nbsp; ${referencia}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 40px 8px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td width="50%" style="padding-right:6px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F8F9FB;border-radius:6px;border:1px solid #E4E6EA;"><tr><td style="padding:14px;text-align:center;">
                <p style="margin:0 0 4px;font-size:11px;color:#777;text-transform:uppercase;letter-spacing:.06em;">Calificación general</p>
                <p style="margin:0;font-size:30px;font-weight:700;color:#1a1a1a;">${encuesta.p5_general ?? "—"}/5</p>
                <p style="margin:2px 0 0;font-size:18px;color:#F5B800;">${estrellas(encuesta.p5_general)}</p>
              </td></tr></table>
            </td>
            <td width="50%" style="padding-left:6px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F8F9FB;border-radius:6px;border:1px solid #E4E6EA;"><tr><td style="padding:14px;text-align:center;">
                <p style="margin:0 0 4px;font-size:11px;color:#777;text-transform:uppercase;letter-spacing:.06em;">¿Recomendaría Pipsa?</p>
                <p style="margin:10px 0 0;font-size:30px;font-weight:700;color:${encuesta.recomendaria ? "#16a34a" : "#dc2626"};">${encuesta.recomendaria ? "✓ Sí" : "✗ No"}</p>
              </td></tr></table>
            </td>
          </tr></table>
        </td>
      </tr>
      <tr>
        <td style="padding:12px 40px 8px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F8F9FB;border-radius:6px;border:1px solid #E4E6EA;overflow:hidden;">
            <tr style="background:#F5B800;"><td colspan="2" style="padding:10px 20px;"><p style="margin:0;font-size:13px;font-weight:700;color:#1a1a1a;text-transform:uppercase;letter-spacing:0.08em;">Detalle de respuestas</p></td></tr>
            ${filaEstrellas(1, general ? "Atención del personal" : "Atención del técnico", encuesta.p1_atencion, "#ffffff")}
            ${filaOpcion(2, general ? "Servicios en el tiempo acordado" : "Servicio en tiempo acordado", encuesta.p2_tiempoAcordado, "#F8F9FB")}
            ${filaEstrellas(3, general ? "Satisfacción con servicios y equipos" : "Satisfacción con la solución", encuesta.p3_satisfaccion, "#ffffff")}
            ${filaOpcion(4, general ? "Se explica el trabajo realizado" : "Técnico explicó el trabajo", encuesta.p4_comunicacion, "#F8F9FB")}
            ${filaEstrellas(5, "Calificación general", encuesta.p5_general, "#ffffff")}
          </table>
        </td>
      </tr>
      ${encuesta.comentarios ? `
      <tr>
        <td style="padding:8px 40px 8px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FFF8E1;border-radius:6px;border:1px solid #F5D67A;"><tr><td style="padding:14px 20px;">
            <p style="margin:0 0 6px;font-size:11px;font-weight:700;color:#7A5900;text-transform:uppercase;letter-spacing:.06em;">Comentarios del cliente</p>
            <p style="margin:0;font-size:14px;color:#333;line-height:1.6;font-style:italic;">“${esc(encuesta.comentarios)}”</p>
          </td></tr></table>
        </td>
      </tr>` : ""}
      <tr>
        <td style="padding:20px 40px 30px;text-align:center;">
          <a href="${esc(base)}/dashboard/encuestas" style="display:inline-block;background:#1a1a1a;color:#ffffff;text-decoration:none;padding:12px 30px;border-radius:8px;font-size:14px;font-weight:700;">Ver en Control Pipsa →</a>
        </td>
      </tr>`);

  await transporter.sendMail({
    from: `"Control Pipsa" <${process.env.MAIL_USER}>`,
    to: destinatario.email,
    subject: `📋 Encuesta respondida — ${general ? `General${encuesta.periodo ? " " + encuesta.periodo : ""}` : (encuesta.servicio?.folio ?? "S/F")} | ${encuesta.cliente?.nombre ?? "Cliente"}`,
    html,
  });
}

export async function enviarEmailReporteCliente(destinatarios, reporte) {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#0f1117;color:#e8eaf0;border-radius:12px;overflow:hidden;">
      <div style="background:#1a1d27;padding:24px 32px;border-bottom:3px solid #4a90d9;display:flex;align-items:center;gap:16px;">
        ${LOGO}
        <div>
          <p style="margin:0;font-size:18px;font-weight:700;color:#fff;">🔔 Nuevo reporte de cliente</p>
          <p style="margin:0;font-size:13px;color:#4a90d9;">Control Pipsa — Notificación automática</p>
        </div>
      </div>
      <div style="padding:28px 32px;">
        <div style="display:flex;gap:12px;margin-bottom:20px;">
          <div style="flex:1;background:#1a1d27;border-radius:8px;padding:14px 18px;border:1px solid #2a2d3a;">
            <p style="margin:0 0 4px;font-size:11px;color:#7a8099;text-transform:uppercase;letter-spacing:.06em;">Folio</p>
            <p style="margin:0;font-size:20px;font-weight:700;color:#4a90d9;">${reporte.folio}</p>
          </div>
          <div style="flex:1;background:#1a1d27;border-radius:8px;padding:14px 18px;border:1px solid #2a2d3a;">
            <p style="margin:0 0 4px;font-size:11px;color:#7a8099;text-transform:uppercase;letter-spacing:.06em;">Cliente</p>
            <p style="margin:0;font-size:15px;font-weight:600;color:#fff;">${reporte.cliente?.nombre ?? "—"}</p>
          </div>
        </div>
        ${reporte.montacargas ? `
        <div style="background:#1a1d27;border-radius:8px;padding:14px 18px;border:1px solid #2a2d3a;margin-bottom:16px;">
          <p style="margin:0 0 4px;font-size:11px;color:#7a8099;text-transform:uppercase;letter-spacing:.06em;">Equipo</p>
          <p style="margin:0;font-size:14px;color:#fff;">#${reporte.montacargas.numeroEconomico} — ${reporte.montacargas.marca} ${reporte.montacargas.modelo ?? ""}</p>
        </div>` : ""}
        <div style="background:#1a1d27;border-radius:8px;padding:14px 18px;border:1px solid #2a2d3a;margin-bottom:16px;">
          <p style="margin:0 0 6px;font-size:11px;color:#7a8099;text-transform:uppercase;letter-spacing:.06em;">Descripción del reporte</p>
          <p style="margin:0;font-size:14px;color:#fff;">${reporte.descripcion}</p>
        </div>
        ${reporte.foto ? `
        <div style="margin-bottom:16px;">
          <p style="margin:0 0 8px;font-size:11px;color:#7a8099;text-transform:uppercase;letter-spacing:.06em;">Foto adjunta</p>
          <img src="${reporte.foto}" style="width:100%;max-width:400px;border-radius:8px;border:1px solid #2a2d3a;" />
        </div>` : ""}
        <p style="font-size:13px;color:#7a8099;margin:0;">Reportado el ${new Date(reporte.createdAt).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
      </div>
      <div style="background:#1a1d27;padding:16px 32px;text-align:center;border-top:1px solid #2a2d3a;">
        <p style="margin:0;font-size:12px;color:#7a8099;">Control Pipsa — Portal de clientes</p>
        <p style="margin:4px 0 0;font-size:11px;color:#4a5068;">Este es un mensaje automático, no responder.</p>
      </div>
    </div>
  `;

  for (const dest of destinatarios) {
    await transporter.sendMail({
      from: `"Control Pipsa" <${process.env.MAIL_USER}>`,
      to: dest.email,
      subject: `🔔 Nuevo reporte — ${reporte.folio} | ${reporte.cliente?.nombre ?? "Cliente"}`,
      html,
    });
  }
}