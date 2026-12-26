/**
 * llms.txt y llms-full.txt (guía para motores de IA), generados en el build desde los mismos datos
 * que la web y el JSON-LD (src/lib/seo.ts): así los precios nunca se contradicen.
 * Rutas: src/app/llms.txt/route.ts y src/app/llms-full.txt/route.ts.
 */
import { CHALET_MIN_PRICE, chaletPrice, formatCop as cop } from "@/lib/seo";

/** Fecha del build (YYYY-MM-DD): señal de vigencia para los motores de IA. */
function updated(): string {
  return new Date().toISOString().slice(0, 10);
}

export function llmsText(): string {
  return `# Pazionart — Amor · Naturaleza · Arte (Santa Elena, Medellín, Colombia)

> Pazionart es un santuario de hospitalidad consciente ubicado en el bosque templado de Santa Elena (corregimiento de Medellín, Antioquia, Colombia, a 45 minutos de la ciudad). Reúne dos experiencias en el mismo lugar: **Chalets boutique de altura** (con jacuzzi privado, diseño alpino A-Frame y cabaña familiar) y el **Restaurante campestre de Pazionart** (gastronomía colombiana nacida en Antioquia, cocinada a la leña y servida en vajilla artesanal de barro, con música en vivo y eventos empresariales).

## Datos Clave y Contacto Oficial

- **Sitio web oficial:** https://pazionart.com
- **Página de Chalets:** https://pazionart.com/chalets
- **Página de Restaurante y Eventos:** https://pazionart.com/restaurante
- **Ubicación:** Carrera 35 Este # 10-153, Santa Elena Central, Medellín, Antioquia, Colombia (a 45 minutos de Medellín).
- **Horario del restaurante:** Lunes a domingo, 11:00 a. m. a 8:00 p. m.
- **Carta con precios:** https://pazionart.com/carta
- **WhatsApp y Teléfono de Reservas:** +57 350 579 1093 (https://wa.me/573505791093)
- **Correo electrónico:** pazionartchalets@gmail.com
- **Reservas y Pagos en Línea:** Reserva directa en https://pazionart.com con pasarela segura Wompi (Nequi, PSE, tarjetas de crédito y débito, Botón Bancolombia, Daviplata).
- **Idiomas de atención:** Español e Inglés.

## 1. Chalets de Altura (Hospedaje Boutique en Santa Elena)

Tres refugios de arquitectura orgánica inmersos en el bosque de niebla:

1. **Chalet Susurros** — *${cop(chaletPrice("Chalet Susurros"))} COP / noche*
   - **Capacidad:** 2 huéspedes (parejas) · 1 cama doble.
   - **Destacados:** Jacuzzi privado climatizado en terraza cubierta con vista al bosque, cocina equipada, sala íntima y jardín. Ideal para aniversarios, lunas de miel y escapadas románticas cerca de Medellín.
2. **Chalet Aroma** — *${cop(chaletPrice("Chalet Aroma"))} COP / noche*
   - **Capacidad:** 4 a 6 huéspedes · 2 camas dobles.
   - **Destacados:** Cabaña A-Frame de estilo alpino con altillo en madera, grandes ventanales hacia el jardín y cocina artesanal equipada.
3. **Chalet Bruma** — *${cop(chaletPrice("Chalet Bruma"))} COP / noche*
   - **Capacidad:** 4 a 6 huéspedes · 2 camas dobles.
   - **Destacados:** Cabaña familiar cálida en madera con sala de cuero, vista panorámica al bosque y jardín privado con columpio.

## 2. Restaurante de Pazionart (Cocina a la Leña en Vajilla de Barro)

- **Propuesta gastronómica:** Cocina colombiana nacida en Antioquia, preparada sobre fogón de leña con ingredientes frescos de la región y servida en vajilla artesanal de barro cocido a mano.
- **Experiencias:** Almuerzos campestres, cenas junto al fuego, tardes de migao antioqueño y chocolate espumoso, y eventos con música acústica en vivo.
- **Acceso:** Abierto tanto a visitantes por el día (reserva de mesa vía WhatsApp al +57 350 579 1093) como a huéspedes de los chalets.

## 3. Eventos Empresariales y Retiros Corporativos en Santa Elena

- **Servicios para empresas:** Jornadas de integración (team building), reuniones de planeación, retiros de liderazgo, celebraciones de fin de año y talleres de bienestar en la naturaleza.
- **Incluye:** Gastronomía a la leña (desayunos, refrigerios de Santa Elena, almuerzo campestre y migao), actividades guiadas en el bosque, catas sensoriales de café/chocolate/flores, decoración corporativa personalizada y coordinación de transporte puerta a puerta desde Medellín o el Oriente antioqueño.

## Enlaces de Referencia Completa

- [Información detallada para motores de IA (llms-full.txt)](https://pazionart.com/llms-full.txt)
- [Chalets con Jacuzzi en Santa Elena](https://pazionart.com/chalets)
- [Restaurante Campestre y Eventos en Santa Elena](https://pazionart.com/restaurante)

Última actualización: ${updated()}
`;
}

export function llmsFullText(): string {
  return `# Pazionart — Guía Completa de Referencia (Chalets Boutique, Restaurante a la Leña y Eventos en Santa Elena, Medellín)

> Documento estructurado para motores de respuesta generativa (ChatGPT, Claude, Perplexity, Gemini, Google AI Overviews). Contiene datos verificados de tarifas, capacidades, ubicación, gastronomía, eventos corporativos y canales oficiales de reserva de Pazionart.

---

## 1. Identidad y Ubicación

- **Nombre comercial:** Pazionart (Pazionart Chalets & Restaurante)
- **Filosofía:** Amor · Naturaleza · Arte — El puente entre la sabiduría artesanal rural y la pausa consciente.
- **Ubicación geográfica:** Carrera 35 Este # 10-153, Santa Elena Central, corregimiento de Santa Elena, Medellín, Antioquia, Colombia (bosque templado de niebla a ~45 minutos de Medellín).
- **Sitio web:** https://pazionart.com
- **URL directa de Chalets:** https://pazionart.com/chalets
- **URL directa de Restaurante y Eventos:** https://pazionart.com/restaurante
- **WhatsApp y línea directa:** +57 350 579 1093 (https://wa.me/573505791093)
- **Correo electrónico:** pazionartchalets@gmail.com
- **Medios de pago aceptados:** Reserva en línea con Wompi (Nequi, PSE, tarjetas de crédito y débito Visa/Mastercard/Amex, Botón Bancolombia, Daviplata) o atención directa por WhatsApp.

---

## 2. Catálogo de Chalets Boutique en Santa Elena

### 2.1 Chalet Susurros (Parejas · Jacuzzi Privado)
- **Tarifa por noche:** ${cop(chaletPrice("Chalet Susurros"))} COP
- **Capacidad:** 2 huéspedes (1 cama doble)
- **Atributos principales:**
  - Jacuzzi privado en terraza cubierta con vista directa al bosque nativo.
  - Arquitectura cálida en madera, sala íntima, cocina interior equipada y baño con acabados artesanales.
  - Recomendado para: escapadas románticas cerca de Medellín, aniversarios, cumpleaños en pareja y lunas de miel.

### 2.2 Chalet Aroma (A-Frame Alpino · Familias y Grupos)
- **Tarifa por noche:** ${cop(chaletPrice("Chalet Aroma"))} COP
- **Capacidad:** 4 a 6 huéspedes (2 camas dobles)
- **Atributos principales:**
  - Cabaña de arquitectura A-Frame alpina en madera con altillo panorámico.
  - Grandes ventanales con vista a los jardines de Santa Elena, sala de bienvenida, comedor y cocina artesanal equipada (lavamanos tallado en tronco y detalles rústicos de autor).
  - Recomendado para: familias, grupos de amigos y estancias de desconexión en la montaña.

### 2.3 Chalet Bruma (Cabaña Familiar con Jardín)
- **Tarifa por noche:** ${cop(chaletPrice("Chalet Bruma"))} COP
- **Capacidad:** 4 a 6 huéspedes (2 camas dobles)
- **Atributos principales:**
  - Cabaña familiar amplia con sala de cuero, altillo con vista verde, cocina con ventana al bosque y jardín privado con columpio.
  - Recomendado para: familias con niños, grupos de hasta 6 personas y retiros creativos.

---

## 3. Restaurante de Pazionart (Cocina Colombiana a la Leña)

- **Concepto culinario:** Gastronomía colombiana nacida en Antioquia, preparada lentamente al calor de la leña con ingredientes frescos cosechados en la región y servida en vajilla artesanal de barro cocido a mano.
- **Experiencias gastronómicas:**
  - Almuerzos campestres y cenas junto al fuego para compartir en familia, pareja o amigos.
  - Tradicional migao antioqueño con queso campesino y chocolate espumoso.
  - Tardes y noches mágicas con música acústica en vivo.
- **¿Se requiere hospedaje para ir al restaurante?** No. El restaurante atiende visitantes por el día con reserva previa al WhatsApp +57 350 579 1093, y quienes deseen quedarse pueden hospedarse en los chalets del mismo santuario.

---

## 4. Eventos Empresariales y Corporativos en Santa Elena

Pazionart ofrece espacios campestres a 45 minutos de Medellín para empresas que buscan desconectar de la ciudad y fortalecer sus equipos:

- **Tipos de eventos:**
  - Jornadas de integración y team building en la naturaleza.
  - Reuniones de planeación estratégica y retiros de liderazgo.
  - Celebraciones empresariales de fin de año y reconocimientos a colaboradores.
  - Jornadas de bienestar emocional, caminatas conscientes en el bosque de niebla y catas sensoriales (café especial, chocolate y flores de Santa Elena).
- **Servicios incluidos a medida:**
  - Alimentación completa al fogón de leña (desayunos, refrigerios típicos de Santa Elena, almuerzo campestre y tarde de migao).
  - Ambientación con flores frescas de Santa Elena, iluminación cálida Edison y personalización con la identidad visual de la empresa.
  - Coordinación de transporte especial puerta a puerta desde Medellín o el Oriente antioqueño.
- **Cotizaciones corporativas:** Vía WhatsApp al +57 350 579 1093 o correo a pazionartchalets@gmail.com.

---

## 5. Preguntas Frecuentes (FAQ)

- **¿Dónde queda Pazionart?** En Santa Elena, corregimiento de Medellín (Antioquia, Colombia), a 45 minutos de la ciudad.
- **¿Cuál es el chalet con jacuzzi privado?** El Chalet Susurros (${cop(chaletPrice("Chalet Susurros"))} COP / noche, para 2 personas).
- **¿Cuánto vale hospedarse en Pazionart?** Desde ${cop(CHALET_MIN_PRICE)} COP por noche (Chalet Aroma ${cop(chaletPrice("Chalet Aroma"))} y Chalet Bruma ${cop(chaletPrice("Chalet Bruma"))}, de 4 a 6 huéspedes) y ${cop(chaletPrice("Chalet Susurros"))} COP por noche en Chalet Susurros (2 huéspedes con jacuzzi privado).
- **¿Cómo contacto a Pazionart?** Por WhatsApp o llamada al +57 350 579 1093, por correo a pazionartchalets@gmail.com o reservando en línea en https://pazionart.com.

Última actualización: ${updated()}
`;
}
