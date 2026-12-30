import IntranetLanguage from "@/components/intranet/IntranetLanguage";
import IntranetShell from "@/components/intranet/IntranetShell";
import IntranetSplash from "@/components/intranet/IntranetSplash";

export default function IntranetPage() {
  return (
    <>
      <IntranetSplash />
      <IntranetLanguage />
      <IntranetShell />
    </>
  );
}
