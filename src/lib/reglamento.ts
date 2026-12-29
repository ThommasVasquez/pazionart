/**
 * Texto del Reglamento de Pazionart Chalet's y del Código de conducta para la
 * prevención de la ESCNNA. Reproducido del documento oficial con membrete.
 * Lo usa la página pública /registro (lectura + aceptación del huésped).
 */

export const REGLAMENTO = {
  intro:
    "Queremos que su estadía en nuestros Chalet's sea lo más cómoda y agradable posible. Para ello le damos a conocer nuestro Reglamento y Recomendaciones:",
  recomendaciones: [
    "El Check-in estará disponible el día de su reserva a partir de las 3:00 p.m., mientras que el Check-out será a la 1:00 p.m. del día de salida. Le solicitamos avisar en recepción con al menos 15 minutos de anticipación para realizar el inventario de la cabaña. En caso de exceder el horario de salida, se aplicará un cargo adicional del 25%.",
    "Para confirmar su reserva, es necesario abonar el 100% del valor total con anticipación.",
    "Le recomendamos que a su llegada verifique con el personal a cargo el inventario de los Chalet's, ya que al momento de su retiro será revisado y, en caso de daños, deberá abonar su precio.",
    "En caso de hacer fogata, esta deberá ser operada y vigilada en todo momento por personas adultas, quienes son responsables del buen manejo y uso de esta, en el espacio designado.",
    "Se permite el ingreso de mascotas, siempre que estén bajo el cuidado y responsabilidad de sus dueños.",
  ],
  normas: [
    "Sacar de las cabañas cualquier mobiliario o elemento al exterior de estas (sillas, almohadas, mesas, etc.).",
    "Traer y utilizar sin autorización previa cualquier otro artículo eléctrico como hervidores, calefactores u otros de alto consumo.",
    "El consumo de sustancias psicoactivas y yagé en las instalaciones.",
    "Hacer fogatas fuera del espacio designado.",
    "Todo huésped, al salir del Chalet, deberá dejar cerradas las ventanas y puertas de entrada, cerrar las llaves de agua y apagar las luces.",
    "El agua es un recurso escaso: utilícela con moderación y responsabilidad.",
    "Los residuos se deberán sacar y depositar en el recipiente que se encuentra en cada Chalet.",
    "En caso de ingresar licor externo, se aplicará un cargo por descorche según nuestras tarifas.",
    "Para asegurar el descanso y la tranquilidad de los pasajeros alojados, está terminantemente prohibido el ingreso de automóviles y/o personas no alojadas.",
    "Se solicita especialmente respetar los horarios de descanso (desde las 12:00 p.m. hasta las 10:00 a.m.), no generando ruidos que afecten la tranquilidad del lugar.",
    "Nuestro personal es responsable del funcionamiento del complejo y está para asistirlo y asesorarlo en sus requerimientos.",
    "El uso racional de las instalaciones implica cooperar en el mantenimiento y la limpieza de las cabañas y los espacios circundantes, con especial atención a la forestación. Recuerde que los niños no son responsables de sus actos y que los adultos deben guiar sus acciones.",
    "Mantenga su entorno cuidado y en óptimas condiciones.",
    "La administración se reserva el derecho de admisión y/o permanencia, y podrá exigir el retiro inmediato de aquellas personas que no cumplan este reglamento.",
    "Todas las pertenencias u objetos de valor deben ser guardados con el debido cuidado por parte de nuestros clientes. Pazionart Chalet's no se hace responsable por las pérdidas o daños que, por descuido o mal manejo, sufran las pertenencias.",
    "Los objetos y valores olvidados dentro de la cabaña por algún huésped quedarán en custodia de la administración por un término de 30 días.",
  ],
  cancelacion: {
    intro:
      "El valor de la reserva será utilizado solamente al final de su estadía como abono a la cuenta final, a menos que anule su reservación. Su devolución se hará de acuerdo con los siguientes ítems:",
    tiers: [
      { cuando: "Si la reserva se anula con 15 o más días de anticipación", valor: "Se reembolsa el 100%" },
      { cuando: "Si la reserva se anula entre 14 y 5 días antes", valor: "Se reembolsa el 50%" },
      { cuando: "Si la reserva se anula con menos de 5 días", valor: "Se reembolsa el 25%" },
      { cuando: "Si la reserva se anula 1 o 2 días antes", valor: "No será reembolsado" },
    ],
    alojado:
      "Cancelación de la reserva estando alojado: en el caso de que el huésped ya se encuentre alojado en los Chalet's y, por el motivo que fuere, se retire antes de la fecha, la empresa se reservará el derecho de reintegrar o no el importe de la estadía no gozada.",
    desastres:
      "Cancelaciones por desastres naturales: en caso de cancelaciones de reserva por desastres naturales, se les dará solo la opción de cambiar la fecha sin cobro adicional.",
  },
} as const;

export const CODIGO_ESCNNA = {
  marco:
    "Pazionart, en cumplimiento de la Ley 679 de 2001, la Ley 1336 de 2009 y la Resolución 3840 de 2009, adopta el presente Código de Conducta para prevenir y contrarrestar toda forma de explotación y abuso sexual de niñas, niños y adolescentes en el desarrollo de su actividad.",
  queEs:
    "La ESCNNA es toda forma de utilización de una persona menor de 18 años en actividades sexuales a cambio de dinero, bienes o cualquier otra retribución. Es un delito en Colombia y una grave vulneración de los derechos de la niñez. Prevenirla es responsabilidad de todos: propietarios, administración, personal, proveedores y huéspedes.",
  compromisos: [
    "No admitir, promover ni facilitar el ingreso de niñas, niños o adolescentes con fines de explotación sexual.",
    "Verificar la identidad de todo huésped y, cuando llegue una persona menor de edad, su parentesco o la autorización del acompañante.",
    "Informar a huéspedes, proveedores y personal que la explotación sexual de menores es un delito sancionado en Colombia.",
    "Capacitar a todo el personal para prevenir, detectar y reportar estos casos.",
    "Reportar de inmediato cualquier caso o sospecha a las autoridades competentes y guardar la evidencia.",
    "Abstenerse de dar información o acceso que facilite el contacto con menores de edad con fines sexuales.",
  ],
  autoridades: [
    { num: "141", who: "ICBF — protección de la niñez" },
    { num: "122", who: "Fiscalía General de la Nación" },
    { num: "123", who: "Policía Nacional — emergencias" },
    { num: "CAI Virtual", who: "Policía — denuncia en línea" },
    { num: "CAIVAS", who: "Fiscalía — atención a víctimas" },
    { num: "Migración", who: "Migración Colombia" },
  ],
  incumplimiento:
    "El incumplimiento de este código es causal de terminación del contrato laboral o comercial y puede acarrear las sanciones penales y administrativas previstas en la ley.",
} as const;
