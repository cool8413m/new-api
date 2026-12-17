import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()

const translations = {
  fr: {
    'about.title': 'Conçu pour la partie discrète de la stack.',
    'about.subtitle':
      "New API est un plan de contrôle ouvert et auto-hébergeable pour les équipes qui traitent l'infrastructure IA comme une surface produit.",
    'about.missionTitle': 'Notre point de vue',
    'about.missionBody':
      "Les fournisseurs de modèles continueront de changer. L'interface entre votre produit et ces fournisseurs ne doit pas changer. Nous construisons la couche ennuyeuse et durable : traduction de protocoles, routage, mesure et gouvernance.",
    'about.stackTitle': 'Pensé pour les opérateurs',
    'about.stackBody':
      "Une passerelle Go, une console React, de vraies bases de données et aucun cloud obligatoire. Inspectez chaque requête, exportez chaque grand livre, exécutez-le là où vous exécutez déjà vos logiciels.",
    'about.contact': "Parler à l'équipe",
    'about.status': 'État du système',
    'about.version': 'Version en cours',
  },
  ja: {
    'about.title': '技術スタックの静かな部分のために。',
    'about.subtitle':
      'New API は、AI インフラをプロダクトの表面として扱うチームのための、オープンでセルフホスト可能なコントロールプレーンです。',
    'about.missionTitle': '私たちの視点',
    'about.missionBody':
      'モデルプロバイダーは変わり続けます。しかし、あなたのプロダクトとプロバイダーの間のインターフェースは変わるべきではありません。私たちは地味で耐久性のある層を作ります。プロトコル変換、ルーティング、計測、ガバナンスです。',
    'about.stackTitle': '運用者のために設計',
    'about.stackBody':
      'Go ゲートウェイ、React コンソール、実際のデータベース、必須のクラウドはありません。すべてのリクエストを検査し、すべての台帳をエクスポートし、ソフトウェアを実行している場所で動かせます。',
    'about.contact': 'チームに相談',
    'about.status': 'システム状態',
    'about.version': '実行バージョン',
  },
  ru: {
    'about.title': 'Создано для тихой части стека.',
    'about.subtitle':
      'New API — открытая плоскость управления с возможностью самостоятельного хостинга для команд, которые относятся к AI-инфраструктуре как к продуктовой поверхности.',
    'about.missionTitle': 'Наша точка зрения',
    'about.missionBody':
      'Провайдеры моделей будут меняться. Интерфейс между вашим продуктом и этими провайдерами меняться не должен. Мы строим скучный и долговечный слой: перевод протоколов, маршрутизацию, измерение и управление.',
    'about.stackTitle': 'Спроектировано для операторов',
    'about.stackBody':
      'Go-шлюз, React-консоль, настоящие базы данных и никакого обязательного облака. Проверяйте каждый запрос, экспортируйте каждый реестр, запускайте там, где уже работает ваш софт.',
    'about.contact': 'Связаться с командой',
    'about.status': 'Состояние системы',
    'about.version': 'Текущая версия',
  },
  vi: {
    'about.title': 'Được xây dựng cho phần tĩnh lặng của stack.',
    'about.subtitle':
      'New API là mặt phẳng điều khiển mã nguồn mở, tự lưu trữ dành cho các đội ngũ coi hạ tầng AI là bề mặt sản phẩm.',
    'about.missionTitle': 'Quan điểm của chúng tôi',
    'about.missionBody':
      'Các nhà cung cấp mô hình sẽ tiếp tục thay đổi. Giao diện giữa sản phẩm của bạn và các nhà cung cấp đó thì không nên thay đổi. Chúng tôi xây dựng lớp bền bỉ và ít hào nhoáng: chuyển đổi giao thức, định tuyến, đo lường và quản trị.',
    'about.stackTitle': 'Thiết kế cho người vận hành',
    'about.stackBody':
      'Cổng Go, bảng điều khiển React, cơ sở dữ liệu thật và không bắt buộc cloud. Kiểm tra mọi yêu cầu, xuất mọi sổ cái, chạy nó ở nơi bạn đã chạy phần mềm.',
    'about.contact': 'Liên hệ đội ngũ',
    'about.status': 'Trạng thái hệ thống',
    'about.version': 'Phiên bản đang chạy',
  },
  'zh-TW': {
    'about.missionBody':
      '模型供應商會不斷變化，但你的產品與它們之間的介面不應如此。我們構建枯燥而持久的層：協議轉換、路由、計量與治理。',
    'about.stackBody':
      'Go 閘道、React 控制台、真實資料庫，且不強制依賴雲。檢查每一次請求，匯出每一份帳本，在運行軟體的地方運行它。',
    'about.version': '執行版本',
  },
}

for (const [locale, entries] of Object.entries(translations)) {
  const file = path.join(root, 'src/i18n/messages', `${locale}.json`)
  const messages = JSON.parse(readFileSync(file, 'utf8'))
  Object.assign(messages, entries)
  writeFileSync(file, `${JSON.stringify(messages, null, 2)}\n`, 'utf8')
  console.log(locale, Object.keys(entries).length)
}
