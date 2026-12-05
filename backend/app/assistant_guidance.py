"""Deterministic customer and partner guidance. Standard library only."""

import re
import unicodedata


def _matches(text: str, pattern: str) -> bool:
    return re.search(rf"\b(?:{pattern})\b", text) is not None


CUSTOMER_GUIDES = (
    (r"reschedul\w*|change (?:the )?(?:date|time|slot)|time badal\w*",
     "Open My Bookings, select the booking, and choose Reschedule if it is available.",
     "My Bookings mein booking kholiye. Agar Reschedule ka option dikhe, naya slot chuniye."),
    (r"cancel\w*",
     "Open My Bookings, select the booking, and review the cancellation options there.",
     "My Bookings mein booking kholkar cancellation ke options dekhiye."),
    (r"track\w*|status|where is my|kahan|kaha|kab aay\w*",
     "Open My Bookings and select your booking to see its status. Live location appears when the provider is sharing it.",
     "Status ke liye My Bookings mein apni booking kholiye. Provider jab location share karenge, tab live location dikhegi."),
    (r"refund\w*|payment\w*|invoice|receipt|paise",
     "Open My Bookings and select the relevant booking to see its payment details. For help, open Help & Support.",
     "Payment details ke liye My Bookings mein booking kholiye. Madad ke liye Help & Support kholiye."),
    (r"address\w*|pata",
     "Choose your service first, then select or add a service address during checkout.",
     "Pehle service chuniye. Checkout mein apna address chuniye ya naya address jodiye."),
    (r"support|contact|complaint|customer care|madad",
     "Open Help & Support in LuckySeva to contact the support team.",
     "Support team se baat karne ke liye LuckySeva mein Help & Support kholiye."),
)

SERVICES = (
    (r"plumb\w*|tap|pipe|leak\w*|nal", "Plumbing"),
    (r"electric\w*|wiring|switch|fan|bijli|pankha", "Electrician"),
    (r"ac|air condition\w*", "AC Repair"),
    (r"clean\w*|safai", "Cleaning"),
    (r"carpent\w*|furniture", "Carpentry"),
    (r"pest\w*|termite\w*|cockroach\w*", "Pest Control"),
    (r"paint\w*", "Painting"),
    (r"washing machine|fridge|refrigerator|appliance\w*", "Appliance Repair"),
)

PROVIDER_GUIDES = (
    (r"location|track\w*|journey|en route|rast\w*",
     "Open the assigned booking in the Partner app. Use the journey controls there and follow the location permission prompt if shown.",
     "Partner app mein assigned booking kholiye. Journey controls use kijiye aur location permission ka prompt aaye toh usse follow kijiye."),
    (r"earn\w*|payout\w*|payment\w*|kamai|paise",
     "Open Earnings in the Partner app to review earnings and payout information.",
     "Kamai aur payout ki details ke liye Partner app mein Earnings kholiye."),
    (r"request\w*|accept\w*|declin\w*|booking\w*|job\w*|kaam",
     "Open Bookings in the Partner app to review incoming requests and assigned jobs.",
     "Naye requests aur assigned jobs ke liye Partner app mein Bookings kholiye."),
    (r"service\w*|profile|availability",
     "Open your profile in the Partner app to manage your services and availability.",
     "Services aur availability manage karne ke liye Partner app mein apni profile kholiye."),
    (r"support|help|contact|madad",
     "Open support in the Partner app to contact the support team.",
     "Support team se baat karne ke liye Partner app mein support kholiye."),
)


def reply(message: str, role: str = "customer") -> str:
    """Return guidance for the latest message without using account data."""
    if role not in ("customer", "provider"):
        raise ValueError("unsupported assistant role")
    text = unicodedata.normalize("NFKC", message[:2000]).casefold()
    text = " ".join(re.sub(r"[^\w\s]", " ", text).split())
    hinglish = _matches(text, r"kaise|kese|kaisa|karna|karo|karu|karni|karwani|chahiye|hai|hain|mera|meri|mujhe|kya|kaha|kahan|namaste|aayega|dekhu|badal\w*")
    guides = CUSTOMER_GUIDES if role == "customer" else PROVIDER_GUIDES
    for pattern, english, hindi in guides:
        if _matches(text, pattern):
            return hindi if hinglish else english

    if role == "customer":
        categories = [label for pattern, label in SERVICES if _matches(text, pattern)]
        if len(categories) == 1:
            category = categories[0]
            if hinglish:
                return f"LuckySeva mein {category} dekhiye. Service select karke available slots aur price dekhiye, phir app mein booking confirm kijiye."
            return f"Look for {category} in LuckySeva. Select a service to check available slots and pricing, then confirm your booking in the app."
        if categories or _matches(text, r"book\w*|service\w*|price\w*|cost|rate\w*|available|slot\w*"):
            if hinglish:
                return "Services kholiye, service chuniye aur price aur available slots dekhiye. Booking checkout mein confirm hogi."
            return "Open Services, choose a service, and review pricing and available slots. Confirm your booking at checkout."
        if hinglish:
            return "Namaste! Main service dhoondhne, booking karne aur booking status dekhne mein madad kar sakta hoon. Aapko kya chahiye?"
        return "I can help you find a service, book it, or check a booking. What would you like to do?"

    if hinglish:
        return "Main requests, assigned bookings, live location aur payouts mein madad kar sakta hoon. Aapko kya chahiye?"
    return "I can help with requests, assigned bookings, live location, and payouts. What would you like to do?"


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Try LuckySeva Assistant locally.")
    parser.add_argument("message")
    parser.add_argument("--role", choices=("customer", "provider"), default="customer")
    arguments = parser.parse_args()
    print(reply(arguments.message, arguments.role))
