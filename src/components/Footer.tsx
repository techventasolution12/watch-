import { storeConfig, type PolicyKey } from '../config/storeConfig';
import { buildWhatsAppOrderUrl, isValidConfiguredUrl } from '../utils/order';

interface FooterProps {
  onOpenPolicy: (key: PolicyKey) => void;
  onNavigateHome: (sectionId?: string) => void;
  onOpenAdmin?: () => void;
}

export function Footer({ onOpenPolicy, onNavigateHome, onOpenAdmin }: FooterProps) {
  const whatsappUrl = buildWhatsAppOrderUrl(storeConfig.contact.whatsappNumber);
  const hasFacebook = isValidConfiguredUrl(storeConfig.contact.facebookUrl);
  const hasInstagram = isValidConfiguredUrl(storeConfig.contact.instagramUrl);

  return (
    <footer className="bg-[#111110] text-[#E4E1DA]">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 border-b border-[#2B2B28] pb-12 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div>
            <button
              type="button"
              onClick={() => onNavigateHome()}
              className="font-display cursor-pointer text-2xl font-medium tracking-tight text-[#FAFAF9]"
            >
              {storeConfig.storeName}
            </button>
            <p className="mt-3 text-sm leading-relaxed text-[#B8B4AA]">
              Style, sophistication and confidence in every second. Delivering exclusively within
              Nepal with Cash on Delivery.
            </p>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-xs font-semibold tracking-[0.14em] text-[#FAFAF9] uppercase">
              Contact
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#B8B4AA]">
              <li>
                <span className="text-[#8E8A80]">WhatsApp: </span>
                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#FAFAF9] underline decoration-[#55524B] underline-offset-4 hover:decoration-[#FAFAF9]"
                  >
                    {storeConfig.contact.displayPhone}
                  </a>
                ) : (
                  <span className="text-[#D8D4CC]">{storeConfig.contact.whatsappNumber}</span>
                )}
              </li>
              <li>
                <span className="text-[#8E8A80]">Delivery Area: </span>
                <span>{storeConfig.contact.serviceArea}</span>
              </li>
            </ul>
          </div>

          {/* Social Channels */}
          <div>
            <h3 className="text-xs font-semibold tracking-[0.14em] text-[#FAFAF9] uppercase">
              Social
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#B8B4AA]">
              <li>
                <span className="text-[#8E8A80]">Facebook: </span>
                {hasFacebook ? (
                  <a
                    href={storeConfig.contact.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#FAFAF9] underline decoration-[#55524B] underline-offset-4 hover:decoration-[#FAFAF9]"
                  >
                    Visit Page
                  </a>
                ) : (
                  <span className="text-[#D8D4CC]">{storeConfig.contact.facebookUrl}</span>
                )}
              </li>
              <li>
                <span className="text-[#8E8A80]">Instagram: </span>
                {hasInstagram ? (
                  <a
                    href={storeConfig.contact.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#FAFAF9] underline decoration-[#55524B] underline-offset-4 hover:decoration-[#FAFAF9]"
                  >
                    Visit Profile
                  </a>
                ) : (
                  <span className="text-[#D8D4CC]">{storeConfig.contact.instagramUrl}</span>
                )}
              </li>
            </ul>
          </div>

          {/* Store Policies */}
          <div>
            <h3 className="text-xs font-semibold tracking-[0.14em] text-[#FAFAF9] uppercase">
              Policies
            </h3>
            <ul className="mt-4 space-y-2 text-sm text-[#B8B4AA]">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicy('privacy')}
                  className="cursor-pointer transition-colors hover:text-[#FAFAF9]"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicy('terms')}
                  className="cursor-pointer transition-colors hover:text-[#FAFAF9]"
                >
                  Terms and Conditions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicy('returns')}
                  className="cursor-pointer transition-colors hover:text-[#FAFAF9]"
                >
                  Return and Refund Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicy('delivery')}
                  className="cursor-pointer transition-colors hover:text-[#FAFAF9]"
                >
                  Delivery Information
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 text-xs text-[#9C978D] sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {storeConfig.storeName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Nepal Cash on Delivery Storefront</span>
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="cursor-pointer text-[#B8B4AA] underline decoration-[#55524B] underline-offset-4 transition-colors hover:text-[#FAFAF9]"
              >
                Admin Portal
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
