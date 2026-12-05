export const categories = [
  "Manicures",
  "Cabeleireiras",
  "Designers de sobrancelhas e cílios",
  "Trancistas",
  "Confeiteiras",
  "Produtoras de marmitas",
  "Decoradoras de festas",
  "Profissionais de buffet",
  "Domésticas e passadeiras",
  "Técnicos de informática e helpdesk",
  "Designers",
  "Webdesigners",
  "Costureiras",
  "Babás",
  "Cuidadores",
  "Churrasqueiros",
  "Poda de árvores",
  "Lavadores de carros"
];

export const neighborhoods = [
  "Centro", "Vila Mendonça", "Planalto", "Umuarama", "Ipanema", "Nova Iorque", "Alvorada"
];

export const neighborhoodCoords = {
  "Centro": [-21.2089, -50.4328],
  "Vila Mendonça": [-21.2000, -50.4250],
  "Planalto": [-21.1900, -50.4100],
  "Umuarama": [-21.2300, -50.4400],
  "Ipanema": [-21.2050, -50.4400],
  "Nova Iorque": [-21.2200, -50.4200],
  "Alvorada": [-21.2150, -50.4500]
};

export const professionals = [
  {
    id: "1",
    name: "Ana Silva",
    category: "Manicures",
    neighborhood: "Centro",
    rating: 4.8,
    reviewsCount: 34,
    avatar: "https://i.pravatar.cc/150?u=a1",
    cover: "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&q=80&w=800",
    description: "Especialista em unhas de gel, fibra de vidro e esmaltação tradicional. Atendimento com hora marcada e hora de qualidade para o seu bem estar.",
    services: [
      { name: "Manicure Simples", price: "R$ 35,00" },
      { name: "Pedicure Simples", price: "R$ 40,00" },
      { name: "Alongamento em Gel", price: "R$ 120,00" }
    ],
    gallery: [
      "https://images.unsplash.com/photo-1522337660859-02fbefca4702?auto=format&fit=crop&q=80&w=400",
      "https://images.unsplash.com/photo-1595856985440-6d43513a9482?auto=format&fit=crop&q=80&w=400"
    ]
  },
  {
    id: "2",
    name: "Beatriz Doces",
    category: "Confeiteiras",
    neighborhood: "Planalto",
    rating: 5.0,
    reviewsCount: 128,
    avatar: "https://i.pravatar.cc/150?u=b2",
    cover: "https://images.unsplash.com/photo-1557308536-ee471ef2c3d9?auto=format&fit=crop&q=80&w=800",
    description: "Bolos decorados para todas as ocasiões. Docinhos gourmet, opções tradicionais e personalizadas para sua festa ser inesquecível.",
    services: [
      { name: "Bolo Decorado (kg)", price: "R$ 75,00" },
      { name: "Cento de Brigadeiros", price: "R$ 90,00" },
      { name: "Kit Festa (20 pessoas)", price: "R$ 250,00" }
    ],
    gallery: [
      "https://images.unsplash.com/photo-1587314168485-3236d6710814?auto=format&fit=crop&q=80&w=400"
    ]
  },
  {
    id: "3",
    name: "Camila Tranças",
    category: "Trancistas",
    neighborhood: "Ipanema",
    rating: 4.9,
    reviewsCount: 56,
    avatar: "https://i.pravatar.cc/150?u=c3",
    cover: "https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&q=80&w=800",
    description: "Tranças nagô, box braids, twist e muito mais. Trabalho com materiais de alta qualidade e técnicas que protegem seu cabelo natural.",
    services: [
      { name: "Box Braids", price: "A partir de R$ 180,00" },
      { name: "Nagô (metade)", price: "R$ 80,00" },
      { name: "Manutenção", price: "R$ 100,00" }
    ],
    gallery: [
      "https://images.unsplash.com/photo-1620614064506-c87dffeec697?auto=format&fit=crop&q=80&w=400"
    ]
  },
  {
    id: "4",
    name: "Tech Solutions (João)",
    category: "Técnicos de informática e helpdesk",
    neighborhood: "Vila Mendonça",
    rating: 4.7,
    reviewsCount: 42,
    avatar: "https://i.pravatar.cc/150?u=t4",
    cover: "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&q=80&w=800",
    description: "Manutenção de computadores e notebooks. Formatação, limpeza preventiva, upgrade de hardware (SSD, RAM). Atendimento a domicílio.",
    services: [
      { name: "Formatação com Backup", price: "R$ 120,00" },
      { name: "Limpeza Preventiva", price: "R$ 90,00" },
      { name: "Visita Técnica", price: "R$ 50,00" }
    ],
    gallery: []
  },
  {
    id: "5",
    name: "Larissa Sobrancelhas",
    category: "Designers de sobrancelhas e cílios",
    neighborhood: "Centro",
    rating: 4.9,
    reviewsCount: 89,
    avatar: "https://i.pravatar.cc/150?img=5",
    cover: "https://images.unsplash.com/photo-1512496015851-a1c81ac30920?auto=format&fit=crop&q=80&w=800",
    description: "Especialista em design de sobrancelhas com henna, brow lamination e extensão de cílios foh a foh. Realço o seu olhar com naturalidade.",
    services: [
      { name: "Design com Henna", price: "R$ 45,00" },
      { name: "Extensão de Cílios Volume Brasileiro", price: "R$ 150,00" },
      { name: "Brow Lamination", price: "R$ 110,00" }
    ],
    gallery: [
      "https://images.unsplash.com/photo-1588514986617-5e8a605f6620?auto=format&fit=crop&q=80&w=400"
    ]
  },
  {
    id: "6",
    name: "Marmitas da Vó Lourdes",
    category: "Produtoras de marmitas",
    neighborhood: "Alvorada",
    rating: 4.6,
    reviewsCount: 210,
    avatar: "https://i.pravatar.cc/150?img=9",
    cover: "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&q=80&w=800",
    description: "Comida caseira com gostinho de infância. Marmitas saudáveis, fit e tradicionais. Entregamos no seu trabalho ou residência.",
    services: [
      { name: "Marmita Tradicional Média", price: "R$ 18,00" },
      { name: "Marmita Fit Pequena", price: "R$ 16,00" },
      { name: "Pacote Mensal (20 dias)", price: "R$ 320,00" }
    ],
    gallery: [
      "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&q=80&w=400"
    ]
  },
  {
    id: "7",
    name: "Espaço Cabelo & Arte",
    category: "Cabeleireiras",
    neighborhood: "Nova Iorque",
    rating: 4.8,
    reviewsCount: 115,
    avatar: "https://i.pravatar.cc/150?img=42",
    cover: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&q=80&w=800",
    description: "Cortes modernos, mechas, luzes e tratamentos capilares como progressivas e botox. Transforme seu visual comigo!",
    services: [
      { name: "Corte Feminino", price: "R$ 60,00" },
      { name: "Mechas/Luzes", price: "A partir de R$ 250,00" },
      { name: "Escova Progressiva", price: "A partir de R$ 180,00" }
    ],
    gallery: []
  },
  {
    id: "8",
    name: "Festas Encantadas Decor",
    category: "Decoradoras de festas",
    neighborhood: "Umuarama",
    rating: 5.0,
    reviewsCount: 44,
    avatar: "https://i.pravatar.cc/150?img=33",
    cover: "https://images.unsplash.com/photo-1519671482749-fd098f3bb3a9?auto=format&fit=crop&q=80&w=800",
    description: "Decoração para festas infantis, casamentos, 15 anos e formaturas. Criamos cenários mágicos para o seu evento inesquecível.",
    services: [
      { name: "Decoração Infantil Completa", price: "A partir de R$ 800,00" },
      { name: "Arranjos de Balões Desconstruídos", price: "R$ 150,00" },
      { name: "Pegue e Monte", price: "R$ 250,00" }
    ],
    gallery: [
      "https://images.unsplash.com/photo-1530103862676-de8892bf3cb4?auto=format&fit=crop&q=80&w=400"
    ]
  },
  {
    id: "9",
    name: "Dona Maria Passadeira",
    category: "Domésticas e passadeiras",
    neighborhood: "Planalto",
    rating: 4.9,
    reviewsCount: 67,
    avatar: "https://i.pravatar.cc/150?img=44",
    cover: "https://images.unsplash.com/photo-1581092147712-4eb2e3a73c09?auto=format&fit=crop&q=80&w=800",
    description: "Serviço de passar roupa com agilidade e qualidade. Cuido das suas roupas com muito zelo. Trabalho por diária ou por cesto.",
    services: [
      { name: "Diária de 8 horas", price: "R$ 150,00" },
      { name: "Cesto de Roupa Misto", price: "R$ 40,00" },
      { name: "Peças Sociais Finas (kit)", price: "R$ 30,00" }
    ],
    gallery: []
  }
];

export const testimonialsMock = [
  {
    id: 1,
    profId: "1",
    clientName: "Mariana Costa",
    avatar: "https://i.pravatar.cc/150?u=client1",
    rating: 5,
    comment: "Excelente profissional! Minhas unhas ficaram lindas e duraram semanas.",
    date: "10 Jan 2026"
  },
  {
    id: 2,
    profId: "1",
    clientName: "Juliana Mendes",
    avatar: "https://i.pravatar.cc/150?u=client2",
    rating: 4,
    comment: "Muito cuidadosa e simpática. O ambiente é super agradável.",
    date: "05 Jan 2026"
  },
  {
    id: 3,
    profId: "2",
    clientName: "Carlos Pereira",
    avatar: "https://i.pravatar.cc/150?u=client3",
    rating: 5,
    comment: "Os doces estavam perfeitos! O bolo além de lindo, delicioso.",
    date: "12 Fev 2026"
  },
  {
    id: 4,
    profId: "5",
    clientName: "Fernanda Lima",
    avatar: "https://i.pravatar.cc/150?img=12",
    rating: 5,
    comment: "Amei o design com henna! Meu olhar mudou muito",
    date: "02 Mar 2026"
  },
  {
    id: 5,
    profId: "6",
    clientName: "Roberto Alves",
    avatar: "https://i.pravatar.cc/150?img=11",
    rating: 4,
    comment: "Marmitas muito boas e bem servidas, salva a semana corrida.",
    date: "10 Fev 2026"
  },
  {
    id: 6,
    profId: "8",
    clientName: "Silvia Helena",
    avatar: "https://i.pravatar.cc/150?img=20",
    rating: 5,
    comment: "Decoração da festa de 1 aninho da minha filha ficou um sonho. Obrigada!!",
    date: "20 Jan 2026"
  }
];
