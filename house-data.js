// Facts copied from the bar's current website (propaganda6.tokyo, EN and JA pages, read 11 Dec 2026).
// The source prints one price under the first item of a run; that price is treated as the price of the run (a tier).
// Every number here still needs the venue's confirmation before this preview is used for anything public.

export const hours = { open: '19:00', close: '5:00' };

// [English, Japanese]
const tier = (price, items) => ({ price, items });

export const menu = [
  { id: 'shots', en: 'Shots', ja: 'ショット', groups: [
    { en: 'Special shooters', ja: 'スペシャルショット', tiers: [
      tier(900, [
        ['Kamikaze Blue (blueberry)', 'カミカゼ ブルー（ブルーベリー）'], ['Lemon Drop (shaken)', 'レモン ドロップ（シェイク）'],
        ['Sex on the Beach', 'セックス オン ザ ビーチ'], ['Jäger & Red Bull shot', 'イエガー レッドブル ショット'],
        ['SoCo Lime shot', 'ソコ ライム ショット'], ['Illusion', 'イリュージョン'], ['Slippery Nipple', 'スリップリー ニップル'],
        ['Suicup (watermelon)', 'スイカップ'], ['Woo Woo', 'ウーウー'], ['Jäger & Coke', 'イエガーコーク'],
        ['Orgasm', 'オーガズム'], ['Grasshopper', 'グラスホッパー'], ['Alabama Slammer', 'アラバマスラマー']
      ]),
      tier(1000, [
        ['Pálinka (Romanian fruit brandy)', 'パリンカ'], ['Samurai Bomb', 'サムライボム'],
        ['Kamikaze (Smirnoff Blue 50°)', 'カミカゼ（スミノフブルー50°使用）'], ['Lemon Drop, Propaganda style', 'レモン ドロップ（プロパガンダ スタイル）'],
        ['B-52', 'ビーフィフティーツー'], ['Jäger Bomb', 'イエガーボム']
      ])
    ]},
    { en: 'Tequila shots', ja: 'テキーラショット', tiers: [
      tier(900, [['Jose Cuervo Especial', 'クエルボ・エスペシャル（ゴールド）']]),
      tier(1200, [['Alacrán', 'アラクラン']]),
      tier(1500, [['Patrón', 'パトロン']])
    ]}
  ]},
  { id: 'cocktails', en: 'Cocktails', ja: 'カクテル', groups: [
    { en: 'Vodka', ja: 'ウォッカベース', tiers: [tier(1000, [
      ['Moscow Mule', 'モスコミュール'], ['Vodka & Lime', 'ウォッカ ライム'], ['Vodka & Soda', 'ウォッカ ソーダ'],
      ['Vodka & Tonic', 'ウォッカ トニック'], ['Vodka & 7UP', 'ウォッカ セブンアップ'], ['Screwdriver', 'スクリュードライバー'],
      ['Vodka Cranberry', 'ウォッカ クランベリー'], ['Vodka Grapefruit', 'ウォッカ グレープフルーツ'],
      ['Sex on the Beach', 'セックスオンザビーチ'], ['Cosmopolitan', 'コスモポリタン'], ['Black Russian', 'ブラックルシアン'],
      ['White Russian', 'ホワイトルシアン'], ['Vodka & Coke', 'ウォッカ コーク'], ['Vodka & Red Bull', 'ウォッカ レッドブル'],
      ['Sea Breeze', 'シーブリーズ'], ['Bloody Mary', 'ブラッディメアリー'], ['Salty Dog', 'ソルティドッグ']
    ])]},
    { en: 'Tequila', ja: 'テキーラベース', tiers: [tier(1000, [['Tequila Sunrise', 'テキーラサンライズ'], ['Margarita', 'マルガリータ']])]},
    { en: 'Gin', ja: 'ジンベース', tiers: [tier(1000, [
      ['Gin & Tonic', 'ジントニック'], ['Gin & Lime', 'ジン ライム'], ['Gin Buck', 'ジンバック'], ['Martini', 'マティーニ'], ['Dry Martini', 'ドライマティーニ']
    ])]},
    { en: 'Rum', ja: 'ラムベース', tiers: [tier(1000, [
      ['Rum & Coke', 'ラムコーク'], ['Captain Morgan & Coke', 'キャプテンモルガンコーク'], ['Cuba Libre', 'キューバリバー'], ['Daiquiri', 'ダイキリ']
    ])]},
    { en: 'House classics', ja: 'その他', tiers: [
      tier(1000, [
        ['China Blue', 'チャイナブルー'], ['Dita Grapefruit', 'ディタ グレープフルーツ'], ['Kahlúa Milk', 'カルーアミルク'],
        ['Campari & Soda', 'カンパリソーダ'], ['Campari Grapefruit', 'カンパリグレープフルーツ'], ['Campari Orange', 'カンパリオレンジ'],
        ['Cassis & Soda', 'カシスソーダ'], ['Cassis Oolong', 'カシスウーロン'], ['Cassis Orange', 'カシスオレンジ'],
        ['Cassis Grapefruit', 'カシスグレープフルーツ'], ['Malibu & Coke', 'マリブコーク'], ['Malibu Pine', 'マリブパイン'],
        ['Kir', 'キール'], ['Kir Royale', 'キールロワイヤル'], ['Manhattan', 'マンハッタン'], ['Shandy Gaff', 'シャンディガフ'],
        ['Red Eye', 'レッドアイ'], ['Wine Cooler', 'ワインクーラー'], ['American Lemonade', 'アメリカンレモネード'],
        ['Whisky Sour', 'ウイスキーサワー'], ['Bellini', 'ベリーニ'], ['Mimosa', 'ミモザ'], ['Snowball', 'スノーボール'],
        ['Hulk', 'ハルク'], ['Caipirinha', 'カイピリーニャ'], ['Grasshopper', 'グラスホッパー'], ['Sidecar', 'サイドカー']
      ]),
      tier(1200, [
        ['Fresh Mojito', 'フレッシュ・モヒート'], ['Long Island Iced Tea', 'ロングアイランドアイスティー'],
        ['Long Island Beach', 'ロングアイランドビーチ'], ['Blue Hawaii', 'ブルーハワイ'], ['Mai Tai', 'マイタイ'], ['Piña Colada', 'ピニャコラーダ']
      ])
    ]},
    { en: 'Frozen', ja: 'フローズン', tiers: [tier(1200, [
      ['Frozen Daiquiri', 'フローズン ダイキリ'], ['Frozen Strawberry Daiquiri', 'フローズン ストロベリー ダイキリ'],
      ['Frozen Margarita', 'フローズン マルガリータ'], ['Frozen Strawberry Margarita', 'フローズン ストロベリー マルガリータ']
    ])]}
  ]},
  { id: 'beer', en: 'Beer', ja: 'ビール', groups: [
    { en: 'Bottles', ja: 'ボトル', tiers: [
      tier(900, [['Kirin Ichiban', 'キリン一番搾り'], ['Heartland', 'ハートランド'], ['Heineken', 'ハイネケン'],
        ['Budweiser', 'バドワイザー'], ['Kirin Classic Lager', 'キリン クラシック ラガー'], ['Carlsberg', 'カールスバーグ']]), // EN page: 900, JA page: 950 for Kirin Ichiban. Confirm.
      tier(950, [['Victoria Bitter', 'ビクトリアビター'], ['Coors Light', 'クアーズ ライト']]),
      tier(1000, [['Guinness', 'ギネス']])
    ]},
    { en: 'On tap', ja: '生ビール', tiers: [tier(900, [['Kirin Ichiban draft', 'キリン一番搾り（生）']])]},
    { en: 'And also', ja: 'その他', tiers: [tier(900, [['Smirnoff Ice', 'スミノフ アイス'], ['Kirin Free (alcohol-free)', 'キリン フリー（ノンアルコール）']])]}
  ]},
  { id: 'whisky', en: 'Whisky', ja: 'ウイスキー', groups: [
    { en: 'American', ja: 'アメリカン', tiers: [
      tier(900, [['Jim Beam', 'ジムビーム'], ['I.W. Harper', 'I.W. ハーパー'], ['Four Roses', 'フォアローゼス'],
        ['Seagram’s 7', 'シーグラム 7'], ['Early Times', 'アーリータイムズ'], ['J.W. Dant', 'J.W. ダント'],
        ['Ezra Brooks', 'エズラ ブルックス'], ['Old Grand-Dad', 'オールド グランダッド'], ['Old Crow', 'オールドクロウ']]),
      tier(1000, [['Jack Daniel’s', 'ジャックダニエル'], ['Maker’s Mark', 'メーカーズ マーク'], ['Four Roses Black', 'フォアローゼス ブラック'],
        ['Wild Turkey', 'ワイルドターキー'], ['Henry McKenna', 'ヘンリーマッケンナ'], ['Old Grand-Dad 114', 'オールドグランダッド 114'],
        ['Wild Turkey Rye', 'ワイルドターキー ライ'], ['Jim Beam Rye', 'ジムビーム ライ']]),
      tier(1200, [['I.W. Harper 12 years', 'I.W. ハーパー 12年'], ['Wild Turkey 12 years', 'ワイルドターキー 12年']]),
      tier(1400, [['Booker’s', 'ブッカーズ']])
    ]},
    { en: 'Scotch', ja: 'スコッチ', tiers: [
      tier(900, [['Dewar’s White Label', 'デュワーズ ホワイトラベル'], ['Ballantine’s', 'バランタイン'], ['J&B Rare', 'J&B レア'], ['Famous Grouse', 'フェイマス グラウス']]),
      tier(1000, [['Johnnie Walker Black Label', 'ジョニーウォーカー ブラックラベル'], ['Ballantine’s 12 years', 'バランタイン 12年']]),
      tier(1200, [['Chivas Regal 12 years', 'シーバスリーガル 12年'], ['Cutty Sark 12 years', 'カティーサーク 12年'],
        ['Old Parr 12 years', 'オールドパー 12年'], ['The Glenlivet 12 years', 'グレンリベット 12年'], ['The Macallan 12 years', 'マッカラン 12年'],
        ['Bowmore 12 years', 'ボウモア 12年'], ['Laphroaig 12 years', 'ラフロイグ 12年'], ['Highland Park 12 years', 'ハイランドパーク 12年'],
        ['Glenfiddich', 'グレンフィディック'], ['Glenmorangie', 'グレンモーレンジィ'], ['Knockando', 'ノッカンドゥ']]),
      tier(1400, [['Lagavulin 16 years', 'ラガヴーリン 16年']])
    ]},
    { en: 'Canadian & Irish', ja: 'カナディアン＆アイリッシュ', tiers: [
      tier(900, [['Canadian Club', 'カナディアン クラブ'], ['Jameson', 'ジェムソン'], ['Bushmills', 'ブッシュミルズ'], ['Tullamore D.E.W.', 'タラモアデュー']]),
      tier(1000, [['Canadian Club Black', 'カナディアン クラブ ブラック'], ['Crown Royal', 'クラウン ロイヤル']]),
      tier(1200, [['Black Bush', 'ブラックブッシュ']])
    ]}
  ]},
  { id: 'wine', en: 'Wine & bubbles', ja: 'ワイン・泡', groups: [
    { en: 'White', ja: '白ワイン', bottles: [
      ['Le Mazet Chardonnay', 'ル・マゼ シャルドネ', 900, 4000], ['Meriggio', 'メリッジオ', null, 8000],
      ['Puligny-Montrachet 1er Cru Les Champgains', 'ピュリニー・モンラッシェ 1級 レ・シャンガン', null, 17000]
    ]},
    { en: 'Red', ja: '赤ワイン', bottles: [
      ['Ch. La Grande Métairie', 'シャトー・ラ・グランド・メテリー', 900, 4000], ['Yarden Merlot', 'ヤルデン・メルロー', null, 8000],
      ['Tinto Pesquera Crianza', 'ティント・ペスケラ・クリアンサ', null, 9000], ['Gevrey-Chambertin 1er Cru', 'ジュヴレ・シャンベルタン 1級', null, 17000]
    ]},
    { en: 'Sparkling', ja: 'スパークリング', bottles: [
      ['Sparkling wine', 'スパークリングワイン', 1000, null], ['Martini Brut', 'マルティーニ・ブリュット', null, 8000]
    ]},
    { en: 'Champagne', ja: 'シャンパン', bottles: [
      ['Moët & Chandon', 'モエ・エ・シャンドン', null, 15000], ['Veuve Clicquot', 'ヴーヴ・クリコ', null, 18000], ['Dom Pérignon', 'ドン・ペリニヨン', null, 40000]
    ]}
  ]},
  { id: 'snacks', en: 'Snacks', ja: 'スナック', groups: [
    { en: 'To share', ja: 'おつまみ', tiers: [
      tier(500, [['Stuffed olives', 'オリーブ盛り']]),
      tier(800, [['Banana chips & chocolate', 'バナナチップス＆チョコレート'], ['Mixed nuts', 'ミックスナッツ'], ['Cheese & crackers', 'チーズ＆クラッカー']])
    ]}
  ]}
];

export const party = {
  hours: 2, men: 3500, women: 2500, extension: 1000, minimum: 10,
  standing: 120, seated: 45
};

// Shot King of each year, from the bar's ranking page.
export const kings = [
  [2016, 'Levi', 1113], [2015, 'The Dream Team', 777], [2014, 'David', 888], [2013, 'Mat', 804],
  [2012, 'Nick', 700], [2011, 'Nick', 711], [2010, 'Nick', 868], [2009, 'Erick', 1048]
];
