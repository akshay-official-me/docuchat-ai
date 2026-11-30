import { SiteShell } from "@/components/kit/site-shell";
import { DocuChat } from "@/components/docuchat";

export default function Home() {
  return (
    <SiteShell name="DocuChat AI" tagline="Chat with your documents — cited answers, all in your browser" repo="https://github.com/akshay-official-me/docuchat-ai">
      <DocuChat />
    </SiteShell>
  );
}
