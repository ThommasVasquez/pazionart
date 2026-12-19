"use client";

import { useState } from "react";
import SplashMask from "@/components/SplashMask";

/** La misma entrada animada del sitio, al abrir la intranet. Mientras corre, por detrás se valida la sesión y cargan los datos. */
export default function IntranetSplash() {
  const [show, setShow] = useState(true);
  return show ? <SplashMask onClose={() => setShow(false)} /> : null;
}
