const ko = {
  orderInquiry: {
    leaveBlank: "이 항목은 비워 두세요",
    replayNotice:
      "테스트용 양식입니다. 예시 문의를 전송한 뒤 다시 보내 접수를 확인하세요. 첫 번째 응답은 테스트를 위해 표시하지 않습니다.",
    sendInquiry: "문의 보내기",
    sending: "문의를 전송하고 있습니다. 이 페이지를 닫지 말아 주세요.",
    received:
      "문의가 접수되었습니다. 아직 확정된 주문은 아닙니다. 떡집 직원이 전화로 연락드리겠습니다.",
    reference: "문의 접수 번호",
    unknownOutcome:
      "문의가 접수되었는지 확인할 수 없습니다. 이 페이지를 유지한 채 아래 버튼으로 같은 문의를 다시 보내 주세요. 새 문의를 작성하지 마세요. 문제가 계속되면 떡집으로 전화해 주세요.",
    serverRejected:
      "문의가 접수되지 않았습니다. 입력 내용을 확인한 후 다시 시도하거나 떡집으로 전화해 주세요.",
    rateLimited:
      "현재 문의가 많이 접수되고 있습니다. 최소 10분 후 다시 시도하거나 떡집으로 전화해 주세요.",
    retryInquiry: "같은 문의 다시 보내기",

    title: "맞춤 주문 문의",
    intro:
      "특별한 행사부터 일상의 간식, 감사의 선물까지. 원하시는 내용을 알려 주세요.",
    notice:
      "문의는 확정된 주문이 아닙니다. 떡집 직원이 전화로 연락드려 주문 가능 여부, 가격, 픽업 정보를 상담한 후 주문을 확정합니다.",
    unavailable:
      "온라인 문의 접수는 아직 이용하실 수 없습니다. 이 양식은 미리보기이며 입력한 내용은 전송되거나 저장되지 않습니다. 주문 문의는 떡집으로 전화해 주세요.",
    contact: "전화 문의",
    required: "* 표시 항목은 필수입니다.",
    optional: "(선택)",
    customer: "고객 정보",
    order: "주문 내용",
    check: "입력 내용 확인 (전송되지 않음)",
    submit: "온라인 접수 준비 중",
    valid:
      "입력 내용을 확인했습니다. 전송된 내용은 없습니다. 온라인 접수는 아직 이용할 수 없으니 떡집으로 전화해 주세요.",
    summary: "다음 항목을 확인해 주세요.",
    name: "성함",
    phone: "전화번호",
    email: "이메일",
    quantity: "답례품 수량",
    date: "희망 픽업 날짜",
    time: "희망 픽업 시간",
    requests: "추가 주문 내용 및 요청 사항",
    dateHelp:
      "밴쿠버 기준 오늘 또는 이후 날짜를 선택해 주세요. 가능 여부는 전화로 확인합니다.",
    requiredError: "필수 항목을 작성해 주세요.",
    phoneError: "숫자 7~15자리의 올바른 전화번호를 입력해 주세요.",
    emailError: "올바른 이메일 주소를 입력해 주세요.",
    quantityError: "1 이상의 정수를 입력해 주세요.",
    dateError: "밴쿠버 기준 오늘 또는 이후의 올바른 날짜를 선택해 주세요.",
    timeError: "올바른 픽업 시간을 입력해 주세요.",
    lengthError: "내용이 너무 깁니다. 줄여 주세요.",
    purpose: "어떤 용도로 주문하시나요?",
    eventType: "행사 종류",
    eventOther: "어떤 행사인지 알려 주세요",
    eventCount: "예상 인원 또는 수량",
    eventCountUnit: "인원 / 수량 기준",
    products: "희망하는 떡 종류",
    everydayDetails: "어떤 떡을 원하시나요?",
    budget: "개당 예산 (캐나다 달러)",
    lidPrinting: "포장 뚜껑에 맞춤 인쇄를 원하시나요?",
    printedMessage: "인쇄할 문구",
    allergies: "알레르기가 있나요?",
    allergyDetails: "알레르기 정보 또는 우려 사항",
    pickup: "픽업 희망 일정",
    preferences: "알레르기 및 요청 사항",
    select: "선택해 주세요",
    everydayHelp: "원하시는 떡 종류, 수량, 선호 사항을 자유롭게 적어 주세요.",
    allergyNotice:
      "알레르기 관련 요청의 반영 가능 여부와 교차 접촉 위험은 주문 확정 전 떡집 직원과 반드시 확인해 주세요.",
    priceNotice:
      "답례품은 개당 CAD $8부터 시작하며, 최종 가격은 떡 구성과 포장에 따라 달라집니다.",
    photoTitle: "맞춤 뚜껑 인쇄",
    photoPending: "실제 제작 사례 사진을 준비 중입니다.",
    photoNote: "상담 시 가능한 인쇄 옵션을 문의해 주세요.",
    purposeOptions: {
      event: "행사",
      everyday: "일상",
      favors: "답례품",
    },
    purposeDescriptions: {
      event: "백일, 생일 등 함께하는 특별한 날",
      everyday: "매일의 식탁에 함께할 떡",
      favors: "고마운 마음을 전하는 작은 선물",
    },
    eventOptions: {
      baekil: "백일",
      dol: "돌잔치",
      birthday: "생일",
      corporate: "기업 행사",
      other: "기타",
    },
    budgetOptions: {
      "8-10": "CAD $8–$10",
      "10-15": "CAD $10–$15",
      "15-20": "CAD $15–$20",
      "20+": "CAD $20 이상",
      consultation: "상담이 필요해요",
    },
    printingOptions: {
      yes: "예",
      no: "아니요",
      unsure: "아직 모르겠어요",
    },
    allergyOptions: {
      no: "없음",
      yes: "있음",
      unsure: "잘 모르겠어요",
    },
    countOptions: {
      guests: "인원 (명)",
      items: "수량 (개)",
    },
  },
  siteTitle: "일곱시 떡집",
  metadataDescription:
    "코퀴틀람의 일곱시 떡집. 기념일과 선물, 가족 모임을 위한 한국 전통 떡을 정성껏 준비합니다.",
  skipToContent: "본문으로 건너뛰기",
  nav: {
    home: "홈",
    order: "주문 안내",
    products: "판매처 찾기",
    gallery: "갤러리",
    request: "주문하기",
    language: "언어 선택",
    switchToEnglish: "EN",
    switchToKorean: "KR",
    englishLanguageName: "영어",
    koreanLanguageName: "한국어",
    openMenu: "메뉴 열기",
    closeMenu: "메뉴 닫기",
  },
  hero: {
    eyebrow: "한국 전통 떡집 · 코퀴틀람, BC",
    title: "소중한 순간을 위한 정성스러운 우리 떡",
    secondaryTitle: "Korean rice cakes for meaningful moments.",
    intro:
      "일곱시 떡집은 코퀴틀람에서 기념일, 선물, 가족 모임을 위한 한국 전통 떡을 정성껏 준비합니다.",
    secondaryIntro:
      "7 Korean Bakery prepares Korean rice cakes for celebrations, gifts, and family gatherings in Coquitlam, BC.",
    request: "주문 문의하기",
    gallery: "사진 보기",
  },
  introduction: {
    eyebrow: "우리의 이야기",
    title: "기념일과 모임을 위해 정성껏 준비합니다",
    secondaryTitle: "Made for celebrations, gifts, and gatherings",
    body: "생일과 백일, 돌잔치와 결혼식부터 선물, 가족 모임과 지역 행사까지. 소중한 순간을 나누는 자리에 함께할 떡을 준비합니다.",
    secondaryBody:
      "From birthdays, baek-il, and dol celebrations to weddings, gifts, family gatherings, and community events, we prepare rice cakes to share at meaningful moments.",
  },
  ordering: {
    eyebrow: "간편한 주문 안내",
    title: "주문은 이렇게 진행됩니다",
    secondaryTitle: "How ordering works",
    intro: "주문 요청 또는 상담 문의 중 편한 방법으로 시작해 주세요.",
    secondaryIntro: "Start with an order request or ask us for a consultation.",
    steps: [
      {
        title: "주문 요청",
        secondaryTitle: "Send a request",
        body: "원하시는 내용과 희망 픽업 날짜를 알려 주세요.",
        secondaryBody:
          "Tell us what you would like and your preferred collection date.",
      },
      {
        title: "상담 및 확인",
        secondaryTitle: "Hear from us",
        body: "가능 여부와 자세한 내용, 가격을 확인합니다.",
        secondaryBody: "We review availability, details, and pricing.",
      },
      {
        title: "주문 확정",
        secondaryTitle: "Confirm your order",
        body: "주문과 픽업 정보를 함께 확인합니다.",
        secondaryBody: "We confirm the order and collection details with you.",
      },
    ],
    notice:
      "요청을 보내주셔도 주문이 자동으로 확정되지는 않습니다. 메뉴 선택이 어려우시면 상담을 요청해 주세요.",
    secondaryNotice:
      "Submitting a request does not automatically confirm an order. Ask for a consultation if you need help choosing.",
  },
  occasions: {
    eyebrow: "함께하는 순간",
    title: "모든 특별한 날에",
    secondaryTitle: "For life's meaningful moments",
    items: [
      { en: "Birthday", ko: "생일" },
      { en: "Baek-il", ko: "백일" },
      { en: "Dol", ko: "돌" },
      { en: "Wedding", ko: "결혼식" },
      { en: "Family gathering", ko: "가족 모임" },
      { en: "Corporate or community event", ko: "회사·지역 행사" },
      { en: "Gifts", ko: "선물" },
      { en: "Other special occasions", ko: "그 밖의 특별한 날" },
    ],
  },
  store: {
    eyebrow: "방문 안내",
    title: "매장 및 영업시간",
    secondaryTitle: "Store & hours",
    today: "오늘",
    hoursTitle: "영업시간",
    notice: "공휴일에는 영업시간이 변경될 수 있으니 방문 전 확인해 주세요.",
    secondaryNotice:
      "Holiday hours may vary. Please contact us before visiting.",
    link: "영업시간 및 판매처",
    secondaryLink: "Store Hours & Locations",
    mapLink: "지도 보기",
  },
  gallery: {
    eyebrow: "사진으로 만나는 순간",
    title: "갤러리",
    secondaryTitle: "A little look around",
    imageLabel: "갤러리 이미지",
    comingSoon: "사진 준비 중",
    secondaryComingSoon: "Photo coming soon",
    link: "갤러리 보기",
    secondaryLink: "View Gallery",
  },
  invitation: {
    eyebrow: "소중한 날을 함께 준비해요",
    title: "특별한 날을 준비하고 계신가요?",
    secondaryTitle: "Planning a special occasion?",
    button: "주문 문의 시작하기",
    secondaryButton: "Start Your Order Request",
  },
  footer: {
    addressLabel: "주소",
    contactLabel: "문의",
    navigation: "둘러보기",
    privacy: "개인정보 보호 안내",
    rights: "All rights reserved.",
    backToTop: "맨 위로",
  },
};

export default ko;
