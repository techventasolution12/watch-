import { X } from 'lucide-react';
import { type PolicyDocument } from '../config/storeConfig';

interface PolicyModalProps {
  policy: PolicyDocument | null;
  onClose: () => void;
}

export function PolicyModal({ policy, onClose }: PolicyModalProps) {
  if (!policy) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111110]/65 px-4 py-8 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
    >
      <div className="animate-modal-in flex max-h-[85vh] w-full max-w-xl flex-col border border-[#E4E2DC] bg-[#FAFAF9] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#E4E2DC] px-6 py-5">
          <div>
            <h2 id="policy-modal-title" className="font-display text-2xl font-medium text-[#111110]">
              {policy.title}
            </h2>
            <p className="mt-1 text-xs text-[#5C5A55]">{policy.lastUpdated}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${policy.title}`}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#111110] hover:bg-[#F2F1EE]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto px-6 py-6 text-sm leading-relaxed text-[#4C4A46]">
          {policy.sections.map((section) => (
            <section key={section.heading}>
              <h3 className="text-sm font-semibold text-[#111110]">{section.heading}</h3>
              <p className="mt-1.5">{section.body}</p>
            </section>
          ))}
        </div>

        <div className="border-t border-[#E4E2DC] px-6 py-4 text-right">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] cursor-pointer border border-[#111110] px-6 text-xs font-semibold text-[#111110] hover:bg-[#111110] hover:text-[#FAFAF9]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
