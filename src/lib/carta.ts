/** La carta pública (/api/public/menu): la usan /menu y el registro de huéspedes. */
export interface Dish {
  id: string;
  name: string;
  description: string;
  choices: string[];
  price: number;
  available: boolean;
}
export interface MenuSection {
  category: string;
  group: string;
  items: Dish[];
}
export interface MenuDay {
  date: string;
  carta: boolean;
  holiday: string | null;
  menu: { soups: string[]; proteins: string[]; sides: string[]; note: string } | null;
}
export interface PublicMenu {
  today: string;
  days: MenuDay[];
  price: number;
  sections: MenuSection[];
  whatsapp: string;
  instagram: string;
}

const ORDER = ["desayunos", "entradas", "fuertes", "postres", "bebidas"];
const TITLES: Record<string, { es: string; en: string }> = {
  desayunos: { es: "Desayunos", en: "Breakfast" },
  entradas: { es: "Entradas", en: "Starters" },
  fuertes: { es: "Principales", en: "Main courses" },
  postres: { es: "Postres", en: "Desserts" },
  bebidas: { es: "Bebidas", en: "Drinks" },
  "Bebidas frías": { es: "Bebidas frías", en: "Cold drinks" },
  "Bebidas calientes": { es: "Bebidas calientes", en: "Hot drinks" },
  "Sodas de autor": { es: "Sodas de autor", en: "House sodas" },
  Infusiones: { es: "Infusiones", en: "Herbal teas" },
  Licores: { es: "Licores", en: "Spirits" },
};
export const sortSections = (sections: MenuSection[]) => [...sections].sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));
export const sectionTitle = (s: MenuSection, lang: "es" | "en") => TITLES[s.group]?.[lang] || s.group || TITLES[s.category]?.[lang] || s.category;

export const pesos = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 0 });
export const formatDay = (iso: string, locale: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options }).format(new Date(`${iso}T12:00:00Z`)).replace(/\./g, "");
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
