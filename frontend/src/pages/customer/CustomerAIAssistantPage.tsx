import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Bot, Send, Sparkles } from "lucide-react";
import { FormattedText } from "../../components/ui/FormattedText";
import { useToast } from "../../contexts/ToastContext";
import { customerApi } from "../../services/api";
import { extractErrorMessage } from "../../utils/format";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  engine?: string;
}

const CUSTOMER_PROMPTS = [
  "Where did I spend the most?",
  "How much did I spend this month?",
  "How much of my budget is remaining?",
  "What unusual transactions were detected?",
  "How can I manage my spending?",
  "Which offers are relevant to me?",
];

export const CustomerAIAssistantPage: React.FC = () => {
  const { showToast } = useToast();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm your SmartWallet AI assistant. Ask me anything about your spending, budget, unusual alerts, or matched offers—all answers are grounded in your real account data.",
      engine: "SmartWallet AI",
    },
  ]);

  const askMutation = useMutation({
    mutationFn: (q: string) => customerApi.askAI(q),
    onSuccess: (res) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, engine: res.engine },
      ]);
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, "AI assistant unavailable."), "error");
    },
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
        <h1 className="text-2xl font-extrabold text-[#0B2545]">Customer AI Spending Assistant</h1>
        <p className="text-sm text-slate-500 mt-1">
          Uses Google Gemini when configured, or automatically falls back to our deterministic local metrics engine.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {CUSTOMER_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => sendQuestion(p)}
            disabled={askMutation.isPending}
            className="px-3.5 py-2 rounded-xl bg-white border border-sky-200 text-xs font-semibold text-[#002970] hover:bg-sky-50 transition-colors"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col h-[480px]">
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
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
          {askMutation.isPending && (
            <div className="text-xs font-semibold text-slate-400">Analyzing your wallet metrics...</div>
          )}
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
            placeholder="Ask about your spending, budget, or offers..."
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:border-[#00BAF2]"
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
