import React from "react";
import { Wallet } from "lucide-react";

interface LogoProps {
  compact?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ compact: _compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#002970] to-[#00BAF2] flex items-center justify-center shadow-sm">
        <Wallet className="h-5 w-5 text-white" />
      </div>
      <div>
        <div className="font-extrabold text-base tracking-tight text-[#002970] leading-tight">
          Paytm SmartWallet <span className="text-[#00BAF2]">AI</span>
        </div>
      </div>
    </div>
  );
};
