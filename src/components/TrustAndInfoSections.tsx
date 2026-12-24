import { useState } from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { storeConfig } from '../config/storeConfig';
import { buildWhatsAppOrderUrl } from '../utils/order';
import { type StoreSettings } from '../utils/storeSettingsValidation';

interface TrustAndInfoSectionsProps {
  settings: StoreSettings;
}

export function TrustAndInfoSections({ settings }: TrustAndInfoSectionsProps) {
  const [openFaqId, setOpenFaqId] = useState<string>(settings.faqs[0]?.id || '');
  const whatsappUrl = buildWhatsAppOrderUrl(
    settings.whatsappNumber,
    undefined,
    settings.storeName,
  );

  return (
    <>
      {/* Why Choose Us */}
      <section
        id="why-us"
        aria-labelledby="why-us-heading"
        className="border-b border-[#E4E2DC] bg-[#F2F1EE] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 max-w-2xl">
            <p className="text-xs font-medium tracking-[0.16em] text-[#5C5A55] uppercase">
              Our Commitment
            </p>
            <h2
              id="why-us-heading"
              className="font-display mt-2 text-3xl font-medium tracking-tight text-[#111110] sm:text-4xl"
            >
              Why Choose Us
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4C4A46] sm:text-[15px]">
              Clear policies, direct order confirmation, and Cash on Delivery across Nepal — with no
              exaggerated claims.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-x-10 gap-y-10 border-t border-[#D6D3CB] pt-10 md:grid-cols-2 lg:grid-cols-3">
            {storeConfig.whyChooseUs.map((item) => (
              <div key={item.index} className="flex flex-col">
                <span className="text-xs font-medium text-[#857863] tabular-nums">
                  {item.index}.
                </span>
                <h3 className="mt-3 text-base font-semibold text-[#111110]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4C4A46]">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Customer Reviews (Honest empty state until real reviews exist) */}
      <section
        id="reviews"
        aria-labelledby="reviews-heading"
        className="border-b border-[#E4E2DC] bg-[#FAFAF9] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] text-[#5C5A55] uppercase">
                Verified Feedback
              </p>
              <h2
                id="reviews-heading"
                className="font-display mt-2 text-3xl font-medium tracking-tight text-[#111110] sm:text-4xl"
              >
                Customer Reviews
              </h2>
            </div>
            <p className="text-xs text-[#5C5A55]">
              Only genuine customer submissions are published here.
            </p>
          </div>

          {settings.reviews.length === 0 ? (
            <div className="border border-[#E4E2DC] bg-[#FFFFFF] px-6 py-14 text-center sm:px-10">
              <p className="font-display text-2xl font-medium text-[#111110]">
                No customer reviews published yet.
              </p>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#5C5A55]">
                This section is reserved for genuine feedback collected after real deliveries in
                Nepal. We do not display placeholder testimonials or fabricated ratings.
              </p>
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-7 inline-flex min-h-[44px] items-center justify-center gap-2 border border-[#111110] px-6 text-xs font-medium text-[#111110] transition-colors hover:bg-[#111110] hover:text-[#FAFAF9]"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ask Us on WhatsApp</span>
                </a>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {settings.reviews.map((review) => (
                <article
                  key={review.id}
                  className="flex flex-col border border-[#E4E2DC] bg-[#FFFFFF] p-6"
                >
                  <div className="flex items-center justify-between text-xs text-[#5C5A55]">
                    <span className="tabular-nums">{review.rating} / 5</span>
                    <span>{review.verifiedDate}</span>
                  </div>
                  <p className="mt-4 flex-1 text-sm leading-relaxed text-[#111110]">
                    "{review.comment}"
                  </p>
                  <div className="mt-6 border-t border-[#E4E2DC] pt-4 text-xs">
                    <p className="font-semibold text-[#111110]">{review.customerName}</p>
                    <p className="mt-0.5 text-[#5C5A55]">
                      {review.city}
                      {review.productName ? ` · ${review.productName}` : ''}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* FAQ Section */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="border-b border-[#E4E2DC] bg-[#FAFAF9] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <p className="text-xs font-medium tracking-[0.16em] text-[#5C5A55] uppercase">
              Questions & Policies
            </p>
            <h2
              id="faq-heading"
              className="font-display mt-2 text-3xl font-medium tracking-tight text-[#111110] sm:text-4xl"
            >
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-[#E4E2DC] border-y border-[#E4E2DC]">
            {settings.faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`${faq.id}-panel`}
                    onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
                    className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-4 py-5 text-left transition-colors hover:text-[#5C5A55]"
                  >
                    <span className="text-sm font-semibold text-[#111110] sm:text-[15px]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#5C5A55] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={`${faq.id}-panel`}
                      className="pb-6 pr-8 text-sm leading-relaxed text-[#4C4A46]"
                    >
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
