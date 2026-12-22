import { llmsText } from "@/lib/llms";

// Se genera como archivo estático en el build (output: "export").
export const dynamic = "force-static";

export function GET() {
  return new Response(llmsText(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
