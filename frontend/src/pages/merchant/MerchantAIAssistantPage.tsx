import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Bot, Send, Sparkles } from "lucide-react";
import { FormattedText } from "../../components/ui/FormattedText";
import { useToast } from "../../contexts/ToastContext";
import { merchantApi } from "../../services/api";
import { extractErrorMessage } from "../../utils/format";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  engine?: string;
}

const MERCHANT_PROMPTS = [
  "How much revenue did my business generate?",
  "Which customers are returning?",
  "Which offers perform best?",
  "Which customer segments are relevant to my business?",
  "What patterns can I see in my sales?",
];

export const MerchantAIAssistantPage: React.FC = () => {
  const { showToast } = useToast();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hello! I'm your SmartWallet Merchant AI Advisor. Ask about your store revenue, returning buyers, offer performance, or customer segments.",
      engine: "SmartWallet AI",
    },
  ]);

  const askMutation = useMutation({
    mutationFn: (q: string) => merchantApi.askAI(q),
    onSuccess: (res) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, engine: res.engine },
      ]);
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const sendQuestion = (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed || askMutation.isPending) return;
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setQuestion("");
    askMutation.mutate(trimmed);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B2545]">Merchant AI Business Advisor</h1>
        <p className="text-sm text-slate-500 mt-1">
          Grounded strictly in your authenticated merchant revenue, redemptions, and customer segments.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {MERCHANT_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => sendQuestion(p)}
            disabled={askMutation.isPending}
            className="px-3.5 py-2 rounded-xl bg-white border border-sky-200 text-xs font-semibold text-[#002970] hover:bg-sky-50"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col h-[470px]">
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                  m.role === "user"
                    ? "bg-[#002970] text-white"
                    : "bg-sky-50/80 border border-sky-100 text-[#0B2545]"
                }`}
              >
                {m.role === "assistant" && (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0070E0] mb-1">
                    {m.engine?.includes("Gemini") ? (
                      <Sparkles className="h-3.5 w-3.5" />
                    ) : (
                      <Bot className="h-3.5 w-3.5" />
                    )}
                    <span>{m.engine}</span>
                  </div>
                )}
                <p className="whitespace-pre-line leading-relaxed">
                  {m.role === "assistant" ? <FormattedText text={m.content} /> : m.content}
                </p>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(question);
          }}
          className="mt-4 pt-4 border-t border-slate-100 flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about revenue, returning buyers, or offers..."
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={askMutation.isPending || !question.trim()}
            className="px-5 py-2.5 rounded-xl bg-[#002970] text-white text-sm font-bold disabled:opacity-50 flex items-center gap-2"
          >
            <Send className="h-4 w-4" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
};
