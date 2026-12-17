// Drinks: the menus in use at the bar, photographed in December 2026 (printed menu, shooters, whisky, champagne, VIP bottles, shisha).
// Hours, party plan and Shot Kings: the bar's website, read 11 Dec 2026. The ¥500 happy hour on that website has ended (Javad, 13 Dec 2026).
// The printed menu puts one price on the first item of a run; that price is treated as the price of the run (a tier).
// The energy drink price is lost in glare on the photo, so Red Bull on its own is left out.

export const hours = { open: '19:00', close: '5:00' };

// The weekly programme, from the bar's own schedule (December 2026). It repeats every week (Javad, 13 Dec 2026).
// Keyed by the weekday the night starts, 0 = Sunday. Times are hours after midnight of that day.
export const events = {
  3: { en: 'Golden Grooves', ja: 'ゴールデン・グルーヴス', from: 19.5, to: 23.5 },
  5: { en: 'Pub Crawl', ja: 'パブクロール', from: 19, to: 20.5 },
  6: { en: 'Pub Crawl', ja: 'パブクロール', from: 19, to: 20.5 },
  0: { en: 'Karaoke Night', ja: 'カラオケナイト', from: 19, to: 24 }
};

// [English, Japanese, what is in it (English), what is in it (Japanese)]
const tier = (price, items) => ({ price, items });

export const menu = [
  { id: 'shots', en: 'Shots', ja: 'ショット', groups: [
    { en: 'Shooters', ja: 'シューター', tiers: [
      tier(1000, [
        ['Jäger Red Bull', 'イエーガーレッドブル', 'Jägermeister, Red Bull', 'イエーガーマイスター、レッドブル'],
        ['B-52', 'B-52（ビー・フィフティツー）', 'Baileys, Kahlúa, Triple sec', 'ベイリーズ、カルーア、トリプルセック'],
        ['Lemon Drop', 'レモンドロップ', 'Vodka, Lemon juice, Syrup', 'ウォッカ、レモンジュース、シロップ'],
        ['Cowboy', 'カウボーイ', 'Butterscotch, Baileys', 'バタースコッチ、ベイリーズ'],
        ['Kamikaze', 'カミカゼ', 'Vodka, Triple sec, Lime', 'ウォッカ、トリプルセック、ライム'],
        ['Dirty Toilet', 'ダーティートイレ', 'Kahlúa, Butterscotch, Baileys', 'カルーア、バタースコッチ、ベイリーズ'],
        ['Blow Job', 'ブロージョブ', 'Amaretto, Baileys', 'アマレット、ベイリーズ'],
        ['Shot Gun', 'ショットガン', 'Tequila, Ginger ale', 'テキーラ、ジンジャーエール'],
        ['Porn Star', 'ポルノスター', 'Blue curaçao, Raspberry', 'ブルーキュラソー、ラズベリー'],
        ['Melon Ball', 'メロンボール', 'Vodka, Midori, Orange juice', 'ウォッカ、ミドリ、オレンジジュース'],
        ['Cool Aid', 'クールエイド', 'Vodka, Midori, Amaretto', 'ウォッカ、ミドリ、アマレット'],
        ['Apple Pie', 'アップルパイ', 'Fireball, Apple juice, Lemon', 'ファイアボール、アップルジュース、レモン'],
        ['Wake the Dead', 'ウェイク・ザ・デッド', 'Tequila, Kahlúa, Coffee', 'テキーラ、カルーア、コーヒー'],
        ['Mad Dog', 'マッドドッグ', 'Vodka, Raspberry, Tabasco', 'ウォッカ、ラズベリー、タバスコ'],
        ['Tropical Thunder', 'トロピカルサンダー', 'Midori, Blue curaçao, Banana', 'ミドリ、ブルーキュラソー、バナナ'],
        ['Wet Pussy', 'ウェットプッシー', 'Vodka, Peach, Cranberry', 'ウォッカ、ピーチ、クランベリー'],
        ['Monkey Brains', 'モンキーブレイン', 'Vodka, Baileys, Grenadine', 'ウォッカ、ベイリーズ、グレナデン'],
        ['Baby Guinness', 'ベビーギネス', 'Kahlúa, Baileys', 'カルーア、ベイリーズ'],
        ['Bazooka Joe', 'バズーカ・ジョー', 'Blue curaçao, Baileys, Banana', 'ブルーキュラソー、ベイリーズ、バナナ'],
        ['Incredible Hulk', 'インクレディブル・ハルク', 'Hennessy, Hypnotiq', 'ヘネシー、ヒプノティック'],
        ['Strawberry Shake', 'ストロベリーシェイク', 'Strawberry, Baileys', 'ストロベリー、ベイリーズ'],
        ['Banana Shake', 'バナナシェイク', 'Banana, Baileys', 'バナナ、ベイリーズ']
      ])
    ]},
    { en: 'Bomb shots', ja: 'ボムショット', tiers: [
      tier(1200, [
        ['Jäger Bomb', 'イエーガーボム', 'Jägermeister dropped in Red Bull', 'レッドブルにイエーガーマイスター'],
        ['Sake Bomb', 'サケボム', 'Sake shot dropped in beer', 'ビールに日本酒のショット'],
        ['Irish Car Bomb', 'アイリッシュカーボム', 'Whiskey and Baileys dropped in Guinness', 'ギネスにウイスキーとベイリーズ'],
        ['Boiler Maker', 'ボイラーメーカー', 'Whiskey shot dropped in beer', 'ビールにウイスキーのショット']
      ])
    ]},
    { en: 'Tequila shots', ja: 'テキーラショット', tiers: [
      tier(1000, [
        ['Jose Cuervo Gold', 'ホセ・クエルボ ゴールド']
      ]),
      tier(1200, [
        ['Cuervo 1800 Reposado', 'クエルボ 1800 レポサド']
      ]),
      tier(1500, [
        ['Patrón Silver', 'パトロン シルバー'],
        ['Mezcal Ajal', 'メスカル アハル']
      ]),
      tier(1700, [
        ['Cuervo 1800 Añejo', 'クエルボ 1800 アネホ']
      ])
    ]}
  ]},
  { id: 'cocktails', en: 'Cocktails', ja: 'カクテル', groups: [
    { en: 'House pours', ja: 'スタンダード', tiers: [
      tier(1000, [
        ['Moscow Mule', 'モスコミュール'],
        ['Vodka Lime', 'ウォッカ ライム'],
        ['Vodka Soda or Tonic', 'ウォッカ ソーダ／トニック'],
        ['Screwdriver', 'スクリュードライバー'],
        ['Vodka Cranberry', 'ウォッカ クランベリー'],
        ['Black Russian', 'ブラックルシアン'],
        ['Sea Breeze', 'シーブリーズ'],
        ['Salty Dog', 'ソルティドッグ'],
        ['Gin Tonic or Buck', 'ジントニック／ジンバック'],
        ['Gin Fizz', 'ジンフィズ'],
        ['Rum & Coke', 'ラムコーク'],
        ['Captain Morgan & Coke', 'キャプテンモルガンコーク'],
        ['Cuba Libre', 'キューバリブレ'],
        ['Shandy Gaff', 'シャンディガフ'],
        ['Red Eye', 'レッドアイ'],
        ['Wine Cooler', 'ワインクーラー'],
        ['Bellini', 'ベリーニ'],
        ['Kir', 'キール'],
        ['Mimosa', 'ミモザ'],
        ['China Blue', 'チャイナブルー'],
        ['Kahlúa Milk', 'カルーアミルク'],
        ['Campari Soda', 'カンパリソーダ'],
        ['Campari Orange', 'カンパリオレンジ'],
        ['Cassis Orange', 'カシスオレンジ'],
        ['Cassis Oolong', 'カシスウーロン'],
        ['Malibu & Coke', 'マリブコーク'],
        ['Malibu Pineapple', 'マリブパイナップル'],
        ['Tequila Sunrise', 'テキーラサンライズ']
      ])
    ]},
    { en: 'Classics and long drinks', ja: 'クラシック＆ロング', tiers: [
      tier(1200, [
        ['Red Bull Vodka', 'レッドブルウォッカ', 'Vodka, Red Bull', 'ウォッカ、レッドブル'],
        ['Jäger Bull', 'イエーガーブル', 'Jägermeister, Red Bull', 'イエーガーマイスター、レッドブル'],
        ['Whisky Sour', 'ウイスキーサワー', 'Bourbon, Lemon, Syrup', 'バーボン、レモン、シロップ'],
        ['Manhattan', 'マンハッタン', 'Rye whisky, Vermouth, Bitters', 'ライウイスキー、ベルモット、ビターズ'],
        ['Caipirinha', 'カイピリーニャ', 'Cachaça, Lime, Sugar', 'カシャッサ、ライム、砂糖'],
        ['Negroni', 'ネグローニ', 'Gin, Campari, Cinzano Rosso', 'ジン、カンパリ、チンザノ ロッソ'],
        ['Bloody Mary', 'ブラッディメアリー', 'Vodka, Tomato juice, Spices', 'ウォッカ、トマトジュース、スパイス'],
        ['Margarita', 'マルガリータ', 'Tequila, Cointreau, Lemon', 'テキーラ、コアントロー、レモン'],
        ['Tokyo Iced Tea', '東京アイスティー', 'Vodka, Gin, Rum, Tequila, Melon', 'ウォッカ、ジン、ラム、テキーラ、メロン'],
        ['Mojito', 'モヒート', 'Rum, Lime, Sugar, Fresh mint', 'ラム、ライム、砂糖、フレッシュミント'],
        ['Cosmopolitan', 'コスモポリタン', 'Vodka, Cointreau, Cranberry juice', 'ウォッカ、コアントロー、クランベリージュース'],
        ['Sex on the Beach', 'セックス・オン・ザ・ビーチ', 'Vodka, Framboise, Melon, Pineapple juice, Lemon', 'ウォッカ、フランボワーズ、メロン、パイナップルジュース、レモン'],
        ['Long Island Iced Tea', 'ロングアイランドアイスティー', 'Vodka, Gin, Rum, Tequila, Coke', 'ウォッカ、ジン、ラム、テキーラ、コーラ'],
        ['Piña Colada', 'ピニャコラーダ', 'Rum, Malibu, Pineapple juice, Milk', 'ラム、マリブ、パイナップルジュース、ミルク'],
        ['Incredible Hulk', 'インクレディブル・ハルク', 'Hennessy, Hypnotiq', 'ヘネシー、ヒプノティック'],
        ['Grasshopper', 'グラスホッパー', 'Peppermint, Cacao, Milk', 'ペパーミント、カカオ、ミルク'],
        ['Daiquiri', 'ダイキリ', 'Rum, Lime, Sugar', 'ラム、ライム、砂糖'],
        ['Sidecar', 'サイドカー', 'Brandy, White curaçao, Lemon', 'ブランデー、ホワイトキュラソー、レモン']
      ])
    ]}
  ]},
  { id: 'beer', en: 'Beer', ja: 'ビール', groups: [
    { en: 'Beer', ja: 'ビール', tiers: [
      tier(1100, [
        ['Kirin draft', 'キリン 生ビール', 'Japan', '日本'],
        ['Asahi Super Dry', 'アサヒ スーパードライ', 'Japan', '日本'],
        ['Sapporo Black Label', 'サッポロ 黒ラベル', 'Japan', '日本'],
        ['Yebisu', 'ヱビス', 'Japan', '日本'],
        ['Corona', 'コロナ', 'Mexico', 'メキシコ'],
        ['Heineken', 'ハイネケン', 'Netherlands', 'オランダ'],
        ['Budweiser', 'バドワイザー', 'USA', 'アメリカ'],
        ['Blue Moon', 'ブルームーン', 'USA', 'アメリカ'],
        ['Efes', 'エフェス', 'Turkey', 'トルコ'],
        ['Tiger', 'タイガー', 'Singapore', 'シンガポール'],
        ['Peroni Nastro Azzurro', 'ペローニ ナストロ・アズーロ', 'Italy', 'イタリア'],
        ['Belgian Gold', 'ベルジャンゴールド', 'Belgium', 'ベルギー'],
        ['Guinness', 'ギネス', 'Ireland', 'アイルランド']
      ]),
      tier(800, [
        ['Non-alcoholic beer', 'ノンアルコールビール']
      ])
    ]},
    { en: 'Premixed bottles', ja: 'ボトルカクテル', tiers: [
      tier(1000, [
        ['Smirnoff Ice', 'スミノフ アイス'],
        ['Zima', 'ジーマ']
      ])
    ]}
  ]},
  { id: 'whisky', en: 'Whisky', ja: 'ウイスキー', groups: [
    { en: 'Japanese', ja: 'ジャパニーズ', tiers: [
      tier(1400, [
        ['Chita', '知多'],
        ['Fuji Sanroku', '富士山麓']
      ]),
      tier(2000, [
        ['Yamazaki', '山崎'],
        ['Hakushu', '白州']
      ])
    ]},
    { en: 'Scotch', ja: 'スコッチ', tiers: [
      tier(1000, [
        ['Ballantine’s', 'バランタイン'],
        ['Dewar’s White Label', 'デュワーズ ホワイトラベル']
      ]),
      tier(1200, [
        ['Ballantine’s 12 years', 'バランタイン 12年'],
        ['Bowmore 12 years', 'ボウモア 12年'],
        ['Chivas Regal 12 years', 'シーバスリーガル 12年'],
        ['Johnnie Walker Black', 'ジョニーウォーカー ブラック'],
        ['Knockando', 'ノッカンドゥ'],
        ['Old Parr 12 years', 'オールド パー 12年']
      ]),
      tier(1400, [
        ['Chivas Regal Mizunara', 'シーバスリーガル ミズナラ'],
        ['Glenfiddich', 'グレンフィディック'],
        ['The Glenlivet 12 years', 'ザ・グレンリベット 12年'],
        ['Glenmorangie', 'グレンモーレンジ']
      ]),
      tier(1600, [
        ['Highland Park 12 years', 'ハイランドパーク 12年'],
        ['Laphroaig 10 years', 'ラフロイグ 10年']
      ]),
      tier(1800, [
        ['Lagavulin 16 years', 'ラガヴーリン 16年'],
        ['The Macallan 12 years', 'ザ・マッカラン 12年']
      ])
    ]},
    { en: 'American', ja: 'アメリカン', tiers: [
      tier(1000, [
        ['Jim Beam', 'ジムビーム'],
        ['Jim Beam Rye', 'ジムビーム ライ'],
        ['Jack Daniel’s', 'ジャックダニエル'],
        ['I.W. Harper', 'I.W. ハーパー'],
        ['Four Roses', 'フォアローゼズ'],
        ['Early Times', 'アーリータイムズ'],
        ['Henry McKenna', 'ヘンリー マッケンナ'],
        ['J.W. Dant', 'J.W. ダント'],
        ['Wild Turkey 8 years', 'ワイルドターキー 8年']
      ]),
      tier(1200, [
        ['Maker’s Mark', 'メーカーズマーク']
      ]),
      tier(1400, [
        ['Booker’s', 'ブッカーズ'],
        ['Four Roses Black', 'フォアローゼズ ブラック']
      ]),
      tier(1600, [
        ['Wild Turkey 12 years', 'ワイルドターキー 12年']
      ])
    ]},
    { en: 'Irish', ja: 'アイリッシュ', tiers: [
      tier(1000, [
        ['Jameson', 'ジェムソン'],
        ['Tullamore D.E.W.', 'タラモア デュー'],
        ['The Busker', 'ザ・バスカー']
      ]),
      tier(1200, [
        ['Bushmills', 'ブッシュミルズ']
      ])
    ]},
    { en: 'Canadian', ja: 'カナディアン', tiers: [
      tier(1000, [
        ['Canadian Club', 'カナディアンクラブ']
      ]),
      tier(1200, [
        ['Crown Royal', 'クラウンローヤル']
      ]),
      tier(1400, [
        ['Canadian Club Black', 'カナディアンクラブ ブラック']
      ])
    ]}
  ]},
  { id: 'spirits', en: 'Spirits', ja: 'スピリッツ', groups: [
    { en: 'Vodka', ja: 'ウォッカ', tiers: [
      tier(1000, [
        ['Żubrówka', 'ズブロッカ'],
        ['Absolut', 'アブソルート'],
        ['Smirnoff', 'スミノフ'],
        ['Viru Valge (Barbaris)', 'ヴィル・ヴァルゲ（バルバリス）']
      ]),
      tier(1300, [
        ['Grey Goose', 'グレイグース'],
        ['Belvedere', 'ベルヴェデール']
      ])
    ]},
    { en: 'Gin', ja: 'ジン', tiers: [
      tier(1000, [
        ['Beefeater', 'ビーフィーター']
      ]),
      tier(1200, [
        ['Tanqueray', 'タンカレー'],
        ['Bombay Sapphire', 'ボンベイ・サファイア'],
        ['Cannagin', 'カンナジン']
      ]),
      tier(1400, [
        ['Roku', '六（ROKU）', 'Japan', '日本']
      ]),
      tier(1600, [
        ['Hendrick’s', 'ヘンドリックス']
      ])
    ]},
    { en: 'Rum', ja: 'ラム', tiers: [
      tier(1000, [
        ['Myers’s White or Dark', 'マイヤーズ ホワイト／ダーク'],
        ['Bacardi Blanca', 'バカルディ ブランカ'],
        ['Havana Club 3 years', 'ハバナクラブ 3年'],
        ['Captain Morgan Spiced', 'キャプテンモルガン スパイスト']
      ]),
      tier(1200, [
        ['Bacardi Negra', 'バカルディ ネグラ'],
        ['Havana Club 7 years', 'ハバナクラブ 7年']
      ]),
      tier(1400, [
        ['Ron Zacapa', 'ロン サカパ']
      ])
    ]},
    { en: 'Tequila', ja: 'テキーラ', tiers: [
      tier(1000, [
        ['Jose Cuervo Gold', 'ホセ・クエルボ ゴールド'],
        ['Reyes Silver', 'レイエス シルバー']
      ]),
      tier(1300, [
        ['1800 Reposado', '1800 レポサド']
      ]),
      tier(1600, [
        ['Patrón Silver', 'パトロン シルバー']
      ]),
      tier(1800, [
        ['1800 Añejo', '1800 アネホ']
      ])
    ]},
    { en: 'Brandy and cognac', ja: 'ブランデー＆コニャック', tiers: [
      tier(1000, [
        ['Suntory V.S.', 'サントリー V.S.']
      ]),
      tier(1300, [
        ['Hennessy VS', 'ヘネシー VS']
      ]),
      tier(2000, [
        ['Hennessy VSOP', 'ヘネシー VSOP'],
        ['Courvoisier XO', 'クルボアジェ XO']
      ])
    ]}
  ]},
  { id: 'wine', en: 'Wine, sake & shochu', ja: 'ワイン・日本酒・焼酎', groups: [
    { en: 'Wine', ja: 'ワイン', tiers: [
      tier(1000, [
        ['House wine', 'ハウスワイン'],
        ['Plum wine (umeshu)', '梅酒']
      ])
    ], bottles: [['Sparkling wine', 'スパークリングワイン', 1000, 8000]]},
    { en: 'Japanese sake', ja: '日本酒', tiers: [
      tier(1000, [
        ['Hakkaisan', '八海山']
      ])
    ]},
    { en: 'Shochu', ja: '焼酎', tiers: [
      tier(1000, [
        ['Kyogetsu', '鏡月'],
        ['Kicchomu', '吉四六', 'Wheat', '麦'],
        ['Kuromaru', '黒丸', 'Sweet potato', '芋']
      ])
    ]}
  ]},
  { id: 'soft', en: 'Soft drinks', ja: 'ソフトドリンク', groups: [
    { en: 'Cold', ja: 'コールド', tiers: [
      tier(600, [
        ['Coke', 'コーラ'],
        ['Ginger ale', 'ジンジャーエール'],
        ['Sprite', 'スプライト'],
        ['Tonic water', 'トニックウォーター'],
        ['Orange juice', 'オレンジジュース'],
        ['Grapefruit juice', 'グレープフルーツジュース'],
        ['Pineapple juice', 'パイナップルジュース'],
        ['Apple juice', 'アップルジュース'],
        ['Cranberry juice', 'クランベリージュース'],
        ['Tomato juice', 'トマトジュース'],
        ['Jasmine tea', 'ジャスミン茶'],
        ['Oolong tea', 'ウーロン茶'],
        ['Green tea', '緑茶'],
        ['Straight tea', 'ストレートティー'],
        ['Iced coffee', 'アイスコーヒー'],
        ['Milk', 'ミルク'],
        ['Mineral water', 'ミネラルウォーター']
      ])
    ]},
    { en: 'Hot', ja: 'ホット', tiers: [
      tier(700, [
        ['Hot tea', 'ホットティー'],
        ['Hot coffee', 'ホットコーヒー']
      ])
    ]}
  ]}
];

// On the bar's boards too, but not on the pages yet: Javad is choosing what the menu should show.
// Bottles, champagne and the bottle menu carry a 20% service charge.
export const bottleService = { service: 20, groups: [
  { en: 'Tequila', ja: 'テキーラ', bottles: [['Clase Azul Reposado', 'クラセ アズール レポサド', 180000], ['Patrón Silver', 'パトロン シルバー', 55000], ['1800 Añejo', '1800 アネホ', 60000]] },
  { en: 'Vodka, with 5 cans of Red Bull', ja: 'ウォッカ（レッドブル5本付き）', bottles: [['Grey Goose', 'グレイグース', 35000], ['Belvedere', 'ベルヴェデール', 35000]] },
  { en: 'Whisky', ja: 'ウイスキー', bottles: [['Yamazaki', '山崎', 70000], ['Hakushu', '白州', 70000]] },
  { en: 'Champagne', ja: 'シャンパン', bottles: [['Moët & Chandon', 'モエ シャンドン', 40000], ['Moët & Chandon Rosé', 'モエ シャンドン ロゼ', 58000],
    ['Veuve Clicquot', 'ヴーヴ クリコ', 60000], ['Veuve Clicquot Rosé', 'ヴーヴ クリコ ロゼ', 78000], ['Dom Pérignon', 'ドン ペリニヨン', 150000],
    ['Dom Pérignon Rosé', 'ドン ペリニヨン ロゼ', 180000], ['Louis Roederer Cristal', 'ルイ・ロデレール クリスタル', 220000]] },
  { en: 'Wine', ja: 'ワイン', bottles: [['Alvent Rosé', 'アルヴェント ロゼ', 30000]] }
]};
export const shisha = { price: 3000, flavours: [
  ['Deja Vu', 'デジャブ'], ['Melon', 'メロン'], ['Blueberry', 'ブルーベリー'], ['Double Apple', 'ダブルアップル'], ['Grape', 'グレープ'], ['Grape Mint', 'グレープミント'],
  ['Carpe Diem', 'カルペ・ディエム', 'Mango, melon, cherry, mint', 'マンゴー、メロン、チェリー、ミント'], ['Love 66', 'ラブ66'], ['Ice Cream', 'アイスクリーム'],
  ['Caramel', 'カラメル'], ['Blue Oasis', 'ブルーオアシス'], ['Berry Mix', 'ベリーミックス', 'Raspberry, blackberry, strawberry, ice mint', 'ラズベリー、ブラックベリー、ストロベリー、アイスミント']
]};

// Party prices are not set yet (Javad, 18 Dec 2026): the bar quotes each party itself.
export const party = { standing: 120, seated: 45 };

// Shot King of each year, from the bar's ranking page.
export const kings = [
  [2016, 'Levi', 1113], [2015, 'The Dream Team', 777], [2014, 'David', 888], [2013, 'Mat', 804],
  [2012, 'Nick', 700], [2011, 'Nick', 711], [2010, 'Nick', 868], [2009, 'Erick', 1048]
];
