import { query } from "@anthropic-ai/claude-agent-sdk";

// Pętla agenta: program dostaje wiadomości w miarę, jak Claude pracuje
for await (const message of query({
  prompt: "Przeczytaj notatki.txt i napisz jednym zdaniem, o czym są te notatki.",
  options: {
    allowedTools: ["Read", "Glob"],   // te narzędzia zatwierdzone z góry
    permissionMode: "acceptEdits"     // edycje plików bez pytania
  }
})) {
  if (message.type === "assistant" && message.message?.content) {
    for (const block of message.message.content) {
      if ("text" in block) console.log(block.text);              // odpowiedź Claude
      else if ("name" in block) console.log(`Narzędzie: ${block.name}`); // wywołane narzędzie
    }
  } else if (message.type === "result") {
    console.log(`Koniec: ${message.subtype} · sesja ${message.session_id} · ${message.total_cost_usd.toFixed(4)} USD`);
  }
}
