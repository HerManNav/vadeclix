export async function sendCallbackAlert(sender, callbackId) {
  try {
    await sender.send({
      from: { email: 'formulario@avisos.vadeclix.es', name: 'vadeclix' },
      to: 'clientes@vadeclix.es',
      subject: 'Nueva solicitud de contacto',
      text: `Has recibido una nueva solicitud de contacto en vadeclix.\n\nConsulta la solicitud n.º ${callbackId} en la tabla callbacks de Cloudflare D1.`,
    });
  } catch (error) {
    console.error('Callback email alert failed', { callbackId, reason: error?.code ?? error?.name });
  }
}
