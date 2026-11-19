import { useId, useRef, useState } from 'react';
import { CUSTOMER_SITE_URL } from '@/config/site-links';

const privacyEmail = 'support@luckyseva.com';

const copy = {
  en: {
    title: 'Privacy & Your Data',
    customer: 'We use your mobile number to verify your account. We use your profile details to manage your account and your booking details and service address to arrange and deliver your service. Eligible partners can see your name and service location when deciding whether to take an open request. The assigned partner can also see your phone number to coordinate the visit.',
    partner: 'We use your mobile number and profile details to verify and manage your account. We use your identity verification details to review your application, service and availability details to match bookings, and bank details you provide to manage payouts. Customers can see your public service profile, including your ratings.',
    operations: 'LuckySeva uses service providers to host and operate the app and deliver verification messages. We keep information as needed for these purposes and where required by law.',
    rights: 'You can ask how your data is used, request a correction or deletion, withdraw consent where processing relies on it, nominate someone to exercise your rights after death or incapacity, or raise a privacy complaint. Withdrawing consent may affect services that depend on that data.',
    contact: 'Email our privacy contact. Your email app opens a draft that you can review and send. Share only what we need to locate your account. Never send an OTP, full identity number, or bank details by email.',
    escalation: 'If your grievance remains unresolved after using this contact, you can approach India’s Data Protection Board when the applicable complaint process is available.',
    close: 'Close',
  },
  hi: {
    title: 'गोपनीयता और आपका डेटा',
    customer: 'हम आपके खाते की पुष्टि के लिए मोबाइल नंबर का उपयोग करते हैं। खाते को चलाने के लिए आपकी प्रोफ़ाइल की जानकारी और सेवा उपलब्ध कराने के लिए बुकिंग की जानकारी और पता इस्तेमाल करते हैं। खुली बुकिंग लेने का फैसला करते समय योग्य पार्टनर आपका नाम और सेवा का पता देख सकते हैं। बुकिंग मिलने पर पार्टनर सेवा के लिए संपर्क करने हेतु आपका मोबाइल नंबर भी देख सकता है।',
    partner: 'हम आपके खाते की पुष्टि और प्रबंधन के लिए मोबाइल नंबर और प्रोफ़ाइल की जानकारी इस्तेमाल करते हैं। आवेदन की जाँच के लिए पहचान की जानकारी, बुकिंग मिलाने के लिए सेवाओं और उपलब्धता की जानकारी, और भुगतान के लिए आपके दिए बैंक विवरण का उपयोग करते हैं। ग्राहक आपकी सार्वजनिक सेवा प्रोफ़ाइल और रेटिंग देख सकते हैं।',
    operations: 'ऐप चलाने, होस्ट करने और सत्यापन संदेश भेजने के लिए हम सेवा प्रदाताओं की मदद लेते हैं। हम जानकारी इन उद्देश्यों के लिए या कानून के अनुसार ज़रूरत होने तक रखते हैं।',
    rights: 'आप पूछ सकते हैं कि आपका डेटा कैसे उपयोग होता है, उसे ठीक करने या हटाने का अनुरोध कर सकते हैं, और जहाँ उपयोग सहमति पर आधारित है वहाँ उसे वापस ले सकते हैं। आप मृत्यु या असमर्थता की स्थिति में अपने अधिकारों का उपयोग करने के लिए किसी व्यक्ति को नामित कर सकते हैं या गोपनीयता शिकायत दर्ज कर सकते हैं। सहमति वापस लेने से उस डेटा पर निर्भर सेवाएँ प्रभावित हो सकती हैं।',
    contact: 'गोपनीयता संबंधी अनुरोध हमें ईमेल करें। आपके ईमेल ऐप में एक ड्राफ़्ट खुलेगा जिसे आप जाँचकर भेज सकते हैं। खाते की पहचान के लिए केवल ज़रूरी जानकारी दें। ओटीपी, पूरा पहचान नंबर या बैंक विवरण ईमेल में न भेजें।',
    escalation: 'इस संपर्क के ज़रिए शिकायत हल न होने पर, लागू शिकायत प्रक्रिया उपलब्ध होने पर आप भारत के डेटा संरक्षण बोर्ड से संपर्क कर सकते हैं।',
    close: 'बंद करें',
  },
};

function requestEmail(role: 'customer' | 'partner', request: string) {
  const subject = encodeURIComponent(`LuckySeva privacy request | ${role} | ${request}`);
  return `mailto:${privacyEmail}?subject=${subject}`;
}

const requestTypes = [
  ['Access my data', 'डेटा की जानकारी'],
  ['Correct my data', 'डेटा ठीक करें'],
  ['Erase my data or close my account', 'डेटा हटाएँ या खाता बंद करें'],
  ['Withdraw consent', 'सहमति वापस लें'],
  ['Nomination', 'नामांकन'],
  ['Privacy grievance', 'गोपनीयता शिकायत'],
];

export function PrivacyNotice({ role, settings = false }: { role: 'customer' | 'partner'; settings?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const notice = copy[language];

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={settings ? 'w-full rounded-xl border border-gray-200 p-3 text-left text-sm font-semibold dark:border-gray-700' : 'font-semibold underline underline-offset-2'}
        onClick={() => dialog.current?.showModal()}
      >
        {settings ? 'Privacy & Your Data' : 'Privacy Notice'}
      </button>
      {settings && (
        <a
          className="block rounded-xl border border-gray-200 p-3 text-sm font-semibold dark:border-gray-700"
          href={requestEmail(role, 'Delete my account')}
        >
          Request account deletion
        </a>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        lang={language}
        className="fixed inset-0 m-auto max-h-[85dvh] w-11/12 max-w-lg overflow-y-auto rounded-2xl bg-white p-5 text-left text-sm leading-relaxed text-slate-800 shadow-xl backdrop:bg-slate-950/60 dark:bg-slate-900 dark:text-slate-100"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={titleId} className="text-lg font-bold">{notice.title}</h2>
          <select
            aria-label={language === 'hi' ? 'भाषा' : 'Notice language'}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-900"
            value={language}
            onChange={(event) => setLanguage(event.target.value === 'hi' ? 'hi' : 'en')}
          >
            <option value="en" lang="en">English</option>
            <option value="hi" lang="hi">हिन्दी</option>
          </select>
        </div>
        <div className="mt-4 space-y-3">
          <p>{notice[role]}</p>
          <p>{notice.operations}</p>
          <p>{notice.rights}</p>
          <p>{notice.contact} <a className="underline" href={`mailto:${privacyEmail}`}>{privacyEmail}</a></p>
          <ul className="space-y-2">
            {requestTypes.map(([request, hindiLabel]) => (
              <li key={request}>
                <a
                  className="font-semibold underline underline-offset-2"
                  href={requestEmail(role, request)}
                >
                  {language === 'hi' ? hindiLabel : request}
                </a>
              </li>
            ))}
          </ul>
          <p>{notice.escalation}</p>
          <a
            className="font-semibold underline underline-offset-2"
            href={`${CUSTOMER_SITE_URL}/privacy-policy.html`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {language === 'hi' ? 'पूरी गोपनीयता नीति' : 'Read the full Privacy Policy'}
          </a>
        </div>
        <button type="button" className="mt-5 rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white" onClick={() => dialog.current?.close()}>
          {notice.close}
        </button>
      </dialog>
    </>
  );
}
