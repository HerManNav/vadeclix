export async function sendCallbackAlert(sender, callbackId, { createdAt, name, phone, email, sector, company, comments, location }) {
  try {
    await sender.send({
      from: { email: 'formulario@avisos.vadeclix.es', name: 'vadeclix' },
      to: 'clientes@vadeclix.es',
      subject: 'Nueva solicitud de contacto',
      text: [
        `Solicitud n.º ${callbackId}`,
        `Fecha (hora de Barcelona): ${createdAt.replace('T', ' ')}`,
        '',
        `Nombre: ${name}`,
        `Teléfono / WhatsApp: ${phone}`,
        `Correo electrónico: ${email}`,
        `Nombre del negocio: ${company ?? 'Sin datos'}`,
        `Sector: ${sector ?? 'Sin datos'}`,
        `Ubicación aproximada: ${location ?? 'Sin datos'}`,
        '',
        'Comentarios:',
        comments ?? 'Sin datos',
      ].join('\n'),
    });
  } catch (error) {
    console.error('Callback email alert failed', { callbackId, reason: error?.code ?? error?.name });
  }
}
