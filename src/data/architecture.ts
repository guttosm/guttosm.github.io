import type { ArchitectureLabels } from '../i18n/types';

/*
 * The infrastructure Terraform builds, watched by Datadog: shown on the home page and in the pipeline on the About page.
 * The parts and the ground they stand on are pictures (public/architecture-*.webp). Everything else is drawn from the
 * numbers here by ArchitecturePicture: the frame, the arrows, the names and the electricity.
 * All of it is in px of a picture of FRAME's size.
 */

export type Point = readonly [x: number, y: number];

export const FRAME = { width: 2000, height: 1170 };

/** The outline of every part, which lights up when the electricity reaches it. */
export const OUTLINES = {
  datadog: 'M1657.5 54L1641 47.5L1511 71L1505.5 73.5L1513 143.5L1522 189L1517.5 197.5L1481 214.5L1478 219.5L1478 231.5L1481.5 236L1580 284L1588 286.5L1598.5 286.5L1686.5 245.5L1707 234L1708.5 222.5L1704.5 214L1678.5 200.5L1671.5 138L1667 134L1660 57.5Z',
  iam: 'M1080.5 255L1080.5 265L1084.5 270L1118 288L1121.5 291.5L1180 320.5L1189 320.5L1201.5 315.5L1282 271.5L1287.5 267L1288.5 264L1288.5 248L1283.5 242L1235 215L1237 167L1215.5 152L1195 129L1191.5 127L1172.5 130L1147.5 127L1136.5 133.5L1136 169L1137.5 187L1144.5 219L1086.5 248.5Z',
  aws: 'M806 283.5L800.5 276.5L775.5 263L781 245L781.5 234L776 227.5L767.5 223.5L751 223L736 226.5L730.5 229.5L727.5 233.5L731.5 241L713.5 239L589.5 239L575 240L556.5 245L530 232.5L526.5 232.5L524.5 234L524.5 238L542 253L501.5 275.5L495.5 280.5L494 283.5L494 302.5L499.5 309.5L557 340.5L574.5 346.5L716 347.5L731.5 345L743 340.5L802 308.5L806 303ZM600 131L600 136L620.5 202.5L627.5 211L638.5 212L642.5 209.5L654 165.5L656 167.5L665.5 205L671 211L682 212L686.5 209.5L708.5 140.5L708 135L703.5 130L692.5 129L688.5 131.5L675.5 177L673 172.5L665.5 138.5L658.5 130L647 129L643.5 131L631.5 176.5L629.5 174L619.5 136L613 129.5L603.5 129ZM537 133L535 135.5L534.5 142L540.5 150L543.5 150.5L558 146L568 145.5L574.5 147L577 152L577 160.5L575.5 162L564 160L551 160.5L541 164L533.5 171L530 179.5L530 190L532.5 197L539 205.5L549 212.5L557.5 214L571 211.5L581.5 204.5L583.5 204.5L590 211.5L594 211.5L599.5 208L601.5 203L598 196L597 188L597 154L591 140.5L581 131L570.5 127.5L554.5 127.5ZM734 127L724 129.5L714 137L710 145L710 154.5L713.5 162L723.5 173L749 182.5L751 185.5L750.5 188L746.5 193L741 195L729.5 195.5L711.5 191.5L708.5 197L709.5 201L718.5 210L734 214L745.5 214L756.5 211L766 204L770.5 195L770.5 183.5L768 178L759.5 168.5L751.5 164L731 157L730 152L733.5 147.5L739 145.5L750.5 145.5L764.5 148.5L766.5 147L767 141L759 131.5L744 127Z',
  route53: 'M261 171.5L250 173.5L237 179L228 185.5L219.5 195L211 213.5L202 222L199.5 227L199.5 233L201.5 237.5L213 248L217 258L163.5 288L161 291.5L161 310.5L166.5 316.5L246 359.5L257.5 364.5L266.5 365.5L273.5 364L333.5 332L340 330L365.5 314.5L368.5 310L368.5 292L362 285.5L313.5 259L317 247L327.5 237.5L329 228.5L325.5 221L320 214.5L317 205.5L309 192L297 181L286.5 175.5L274 172Z',
  ecr: 'M1341 233.5L1306 252L1303 256L1302.5 267L1260.5 289.5L1260 324L1242.5 335.5L1238 344L1238 357.5L1243.5 363.5L1345 417.5L1356 418.5L1371 412.5L1464 362L1467 358L1467 342L1462 335L1452.5 330L1446 324L1446 289L1444 286L1417.5 272L1411.5 272L1408.5 267L1381.5 252.5L1375.5 252.5L1372.5 247.5L1345.5 233.5Z',
  alb: 'M452.5 330L443 331.5L408.5 349L362.5 374.5L358 379.5L358 412.5L360.5 416L434.5 456L447 461L454.5 460L536.5 417L541 411L541 381.5L538 374.5L465.5 335.5Z',
  control: 'M827 351.5L818 364L818 370L812.5 383L812.5 405L803 428.5L803 444L807 450L846.5 477L853.5 478.5L920 478L928.5 474L965.5 447L966.5 429L956.5 403.5L957.5 385.5L954 373.5L943 351.5L913 342L885.5 335.5Z',
  secrets: 'M1107 345L1077.5 362L1077.5 425.5L1081 429.5L1130 457.5L1134 458L1164 441L1164.5 377.5L1161.5 373.5L1116 347.5Z',
  s3: 'M1530 324L1516 325.5L1499.5 330L1488.5 335.5L1479.5 343L1475 351L1474.5 361.5L1482.5 405.5L1427.5 436.5L1424 442L1424 458L1425.5 461.5L1430 465L1491 498L1498.5 499.5L1527 514.5L1537.5 518L1552.5 512L1638.5 465.5L1645 459.5L1645.5 446.5L1641.5 440L1596 417L1599.5 406L1600 396.5L1596.5 380L1591 370.5L1593.5 355L1588.5 343L1576.5 334L1560.5 327.5L1544.5 324.5Z',
  ingress: 'M745 450.5L724 438.5L720 438.5L701 448.5L697 457L653.5 480L645.5 478.5L626 489L624 492L624.5 563L645.5 575L650 575L670.5 563L671 498.5L712 475L715 471.5L717 473L717.5 529L723 533.5L727 533.5L743 525L745.5 521.5Z',
  rds: 'M1730.5 348.5L1704.5 349.5L1699 351.5L1679.5 350L1672 353L1667.5 357.5L1664 367L1664.5 380.5L1672.5 407L1678.5 415L1659 423.5L1651.5 432L1651.5 508.5L1602.5 534L1597 543L1597 554.5L1601 560L1672.5 599.5L1705.5 614.5L1718 613.5L1734 606L1815.5 562L1821 557.5L1822.5 553L1822.5 542.5L1816.5 533.5L1768.5 508.5L1767.5 469L1769 432L1761.5 424.5L1744.5 416L1751.5 412L1755 406.5L1754 402L1747.5 396.5L1754 377.5L1754 365L1747 356Z',
  service: 'M802 553.5L796 556L791 562.5L791 576L781 583.5L775 582L770 583L764.5 591.5L754 596.5L749.5 600.5L749 607.5L753 612L797.5 636L808.5 637L858 611L860.5 607.5L860.5 602L856 596.5L845.5 591.5L840 583L829 583.5L818 575L819.5 565L817 559.5L810 554Z',
  nodeC: 'M1095 568L1095 613L1097.5 616.5L1237.5 692.5L1256.5 701L1264 700L1366.5 645.5L1375.5 637.5L1375.5 596L1373 589.5L1352 578L1349.5 572L1332.5 556.5L1310 555L1295.5 546.5L1295 542L1278 526.5L1255.5 525.5L1241 517L1240.5 512L1221.5 496L1196.5 495.5L1192 497L1175.5 512L1175.5 521L1170.5 525L1138 526.5L1120.5 542L1121 551L1098 564Z',
  replica: 'M534 708.5L534.5 717.5L537.5 721.5L597.5 753.5L617 751.5L670 722.5L674.5 717.5L674 704L653 691.5L650.5 686.5L639.5 676L628 675.5L626.5 674L626 664.5L616.5 655L613 653.5L593 654.5L582.5 664.5L581 675L568 677L558.5 686.5L556.5 691L538 701L535 704Z',
  nodeB: 'M895 678.5L895 723.5L897.5 727L1037.5 803L1056.5 811.5L1064 810.5L1166.5 756L1175.5 748L1175.5 706.5L1173 700L1152 688.5L1149.5 682.5L1132.5 667L1110 665.5L1095.5 657L1095 652.5L1078 637L1055.5 636L1041 627.5L1040.5 622.5L1021.5 606.5L996.5 606L992 607.5L975.5 622.5L975.5 631.5L970.5 635.5L938 637L920.5 652.5L921 661.5L898 674.5Z',
  tls: 'M314 637L306.5 640.5L302.5 645L300 652.5L300 665.5L290.5 672.5L289.5 709L261 725.5L258 730L258 740.5L262 746L318 776L326 777L339.5 771.5L387 745L389.5 741.5L389.5 729.5L386 725L356 708L356 692.5L346 684L345 666L340 653L329.5 641.5L322.5 638Z',
  hpa: 'M436 723L419 728.5L406 740.5L401.5 749L398.5 767L402 777.5L379 791.5L378.5 804.5L382 809L434.5 837.5L445.5 840L452.5 838.5L505.5 810L510 806L510.5 797.5L506 790.5L484 779L486 773.5L485 757L476.5 740.5L469 733.5L455.5 726L443.5 723Z',
  broker1: 'M1331.5 699L1318.5 705.5L1311 707L1291.5 718.5L1288.5 722.5L1289.5 808L1300 815.5L1329.5 830.5L1333.5 830.5L1372 809.5L1374 806.5L1373.5 721.5L1367.5 717Z',
  broker2: 'M1391.5 732L1378.5 738.5L1371 740L1351.5 751.5L1348.5 755.5L1349.5 841L1360 848.5L1389.5 863.5L1393.5 863.5L1432 842.5L1434 839.5L1433.5 754.5L1427.5 750Z',
  nodeA: 'M695 788.5L695 833.5L697.5 837L837.5 913L856.5 921.5L864 920.5L966.5 866L975.5 858L975.5 816.5L973 810L952 798.5L949.5 792.5L932.5 777L910 775.5L895.5 767L895 762.5L878 747L855.5 746L841 737.5L840.5 732.5L821.5 716.5L796.5 716L792 717.5L775.5 732.5L775.5 741.5L770.5 745.5L738 747L720.5 762.5L721 771.5L698 784.5Z',
  sqs: 'M1629 724.5L1620.5 729.5L1619 749L1602.5 741L1598.5 741L1591 746.5L1589.5 765L1572 757L1568.5 757.5L1562 762L1561.5 809.5L1525 828.5L1519.5 835.5L1519.5 847L1522.5 851.5L1622 905.5L1632 910L1642 911L1655.5 906.5L1754.5 853L1759.5 847.5L1759.5 835L1755 828.5L1717.5 809L1718 776.5L1717 771L1715 769L1641.5 729.5Z',
  broker3: 'M1451.5 765L1438.5 771.5L1431 773L1411.5 784.5L1408.5 788.5L1409.5 874L1420 881.5L1449.5 896.5L1453.5 896.5L1492 875.5L1494 872.5L1493.5 787.5L1487.5 783Z',
  configmap: 'M650 826.5L641.5 830.5L638 835L638.5 906.5L613 920L607.5 925.5L607 932.5L614 939L668.5 967.5L678 968L737 937.5L741 934L741.5 926.5L737 920L711 906.5L711 872.5L694 847L657.5 828.5Z',
  topic1: 'M1263.5 843L1253 831.5L1239 830L1031 944.5L1027 948.5L1025 954L1025.5 964.5L1029.5 974L1036 981.5L1043 985.5L1053 985.5L1229.5 888L1265 867L1267.5 860L1267.5 854Z',
  topic2: 'M1323.5 876L1313 864.5L1299 863L1091 977.5L1087 981.5L1085 987L1085.5 997.5L1089.5 1007L1096 1014.5L1103 1018.5L1113 1018.5L1289.5 921L1325 900L1327.5 893L1327.5 887Z',
  topic3: 'M1383.5 909L1373 897.5L1359 896L1151 1010.5L1147 1014.5L1145 1020L1145.5 1030.5L1149.5 1040L1156 1047.5L1163 1051.5L1173 1051.5L1349.5 954L1385 933L1387.5 926L1387.5 920Z',
} as const;

export type PartId = keyof typeof OUTLINES;

/** An arrow from one part to another. Ids that are no part are points where arrows split up. */
export interface Cable {
  from: string;
  to: string;
  points: readonly Point[];
  /** Runs inside a Kafka topic, so no arrow is drawn for it */
  inside?: boolean;
  /** Drawn over the parts and not under them */
  above?: boolean;
}

export const CABLES: readonly Cable[] = [
  { from: 'route53', to: 'alb', points: [[265, 310.8], [369.3, 368.1]] },
  { from: 'alb', to: 'ingress', points: [[450, 412.5], [621.3, 506.7]] },
  { from: 'ingress', to: 'service', points: [[685, 541.8], [764.3, 585.4]] },
  { from: 'ingress', to: 'tls', points: [[685, 541.8], [371.3, 714.3]] },
  { from: 'service', to: 'j1', points: [[805, 607.8], [870, 643.5]] },
  { from: 'j1', to: 'nodeB', points: [[870, 643.5], [909.6, 665.3]] },
  { from: 'j1', to: 'nodeA', points: [[870, 643.5], [715, 728.8], [743.5, 744.4]] },
  { from: 'j1', to: 'nodeC', points: [[870, 643.5], [1025, 558.2], [1092.2, 595.2]] },
  { from: 'aws', to: 'control', points: [[650, 302.5], [809.3, 390.1]] },
  { from: 'control', to: 'iam', points: [[885, 431.8], [1129.2, 297.4]] },
  { from: 'control', to: 'nodeC', points: [[885, 431.8], [1109.3, 555.1]] },
  { from: 'nodeC', to: 'secrets', points: [[1289, 594.6], [1059, 468.1], [1101.7, 444.6]] },
  { from: 'nodeC', to: 'j3', points: [[1235, 624.2], [1417, 524.2]] },
  { from: 'j3', to: 's3', points: [[1417, 524.2], [1475.3, 492.1]] },
  { from: 'j3', to: 'ecr', points: [[1417, 524.2], [1235, 424.1], [1292.2, 392.6]] },
  { from: 'nodeC', to: 'j4', points: [[1235, 624.2], [1410, 720.5]] },
  { from: 'j4', to: 'sqs', points: [[1410, 720.5], [1558.7, 802.3]] },
  { from: 'j4', to: 'rds', points: [[1410, 720.5], [1648.8, 589.2]] },
  { from: 'nodeA', to: 'configmap', points: [[835, 844.3], [718.5, 908.3]] },
  { from: 'nodeA', to: 'hpa', points: [[791, 868.5], [644, 787.6], [528, 851.4], [481.8, 826]] },
  { from: 'hpa', to: 'replica', points: [[445, 805.8], [565.3, 739.6]] },
  { from: 'replica', to: 'nodeA', points: [[605, 717.8], [709.7, 775.3]] },
  { from: 'nodeA', to: 'j5', points: [[789, 869.6], [1004, 987.8]] },
  { from: 'j5', to: 'topic1', points: [[1004, 987.8], [1044, 965.8]], above: true },
  { from: 'j5', to: 'j6', points: [[1004, 987.8], [1064, 1020.8]] },
  { from: 'j6', to: 'topic2', points: [[1064, 1020.8], [1104, 998.8]], above: true },
  { from: 'j6', to: 'topic3', points: [[1064, 1020.8], [1124, 1053.8], [1164, 1031.8]], above: true },
  { from: 'nodeB', to: 'topic1', points: [[1035, 734.3], [1221.6, 836.9]] },
  { from: 'topic1', to: 'end1', points: [[1044, 965.8], [1260, 847]], inside: true },
  { from: 'end1', to: 'broker1', points: [[1260, 847], [1307.1, 821.1]] },
  { from: 'topic2', to: 'end2', points: [[1104, 998.8], [1320, 880]], inside: true },
  { from: 'end2', to: 'broker2', points: [[1320, 880], [1367.1, 854.1]] },
  { from: 'topic3', to: 'end3', points: [[1164, 1031.8], [1380, 913]], inside: true },
  { from: 'end3', to: 'broker3', points: [[1380, 913], [1427.1, 887.1]] },
];

/** Where the electricity comes from: a request from outside, AWS itself, and Datadog's own line. */
export const SOURCES = ['route53', 'aws', 'watch'] as const;

/** Datadog's line round the whole map, in two halves that both end at Datadog, with a heartbeat here and there. */
export const WATCH_LINES = [
  'M1030 1132C1012 1132 1012 1126 1002 1126S992 1140 984 1140S974 1112 966 1112S954 1152 946 1152S934 1126 926 1126S916 1132 900 1132H560Q505 1132 457 1106L78 893Q38 870 38 826V300Q38 255 78 232L390 60Q428 38 475 38H900C916 38 916 44 926 44S938 18 950 18S964 58 974 58S986 30 994 30S1006 38 1024 38H1500Q1520 38 1534 50L1550 68',
  'M1030 1132H1440Q1495 1132 1543 1106L1922 893Q1962 870 1962 826V210L1902 239Q1885 248 1868 248H1835C1826 248 1826 254 1820 254S1813 232 1807 232S1800 266 1794 266S1787 242 1781 242S1772 248 1762 248Q1736 248 1702 230',
] as const;
/** The corner the two halves leave open, and everything within the line. */
export const WATCH_CORNER = 'M1470 38H1860Q1885 38 1903 50L1940 75Q1962 90 1962 118V210';
export const WATCHED = 'M560 1132Q505 1132 457 1106L78 893Q38 870 38 826V300Q38 255 78 232L390 60Q428 38 475 38H1860Q1885 38 1903 50L1940 75Q1962 90 1962 118V826Q1962 870 1922 893L1543 1106Q1495 1132 1440 1132Z';
export const WATCH_KNOTS: readonly Point[] = [[827, 38], [1110, 38], [1470, 38], [228, 149], [38, 382], [38, 564], [276, 1004], [827, 1132], [1110, 1132], [1724, 1004], [1962, 210], [1962, 515], [1962, 665]];
/** Small circuits that grow from the line, and the ring each of them ends in. `hides` makes room for larger names. */
export const WATCH_TWIGS: readonly { line: string; end: Point; hides?: boolean }[] = [
  { line: 'M256 134C276 148 288 130 299 126', end: [299, 126] },
  { line: 'M302 108C328 120 342 98 370 87', end: [370, 87] },
  { line: 'M107 233C142 224 142 200 152 190', end: [105, 234] },
  { line: 'M176 193C186 188 188 178 192 168', end: [175, 195] },
  { line: 'M70 545V590C70 625 40 640 40 690', end: [70, 540] },
  { line: 'M78 583V625C78 660 41 668 41 718', end: [78, 578] },
  { line: 'M1922 500V450C1922 420 1960 405 1960 360', end: [1922, 505] },
  { line: 'M1930 538V490C1930 455 1959 440 1959 400', end: [1930, 543] },
  { line: 'M157 909C182 914 170 934 188 953', end: [152, 908] },
  { line: 'M228 948C252 953 246 974 262 994', end: [223, 947], hides: true },
  { line: 'M342 1014C318 1022 306 1010 290 1010', end: [347, 1014] },
  { line: 'M413 1053C390 1048 384 1034 346 1042', end: [418, 1054] },
  { line: 'M1843 909C1818 914 1830 934 1812 953', end: [1848, 908] },
  { line: 'M1772 948C1748 953 1754 974 1738 994', end: [1777, 947] },
  { line: 'M1658 1014C1682 1022 1694 1010 1710 1010', end: [1653, 1014] },
  { line: 'M1587 1053C1610 1048 1616 1034 1654 1042', end: [1582, 1054] },
];

/** The names, with the parts each one stands for. */
export interface ArchitectureName {
  text: string | { key: keyof ArchitectureLabels };
  /** Middle of the text, on its baseline */
  at: Point;
  /** The line from the name to its part */
  leader?: readonly Point[];
  parts: readonly PartId[];
  /** On the light blue of the cluster, which is the same in both themes */
  onCluster?: boolean;
  /** Has little room to grow on small screens */
  tight?: boolean;
}

export const NAMES: readonly ArchitectureName[] = [
  { text: 'Route 53', at: [134, 373], leader: [[196, 358], [220, 340]], parts: ['route53'], tight: true },
  { text: 'ALB', at: [340, 474], leader: [[374, 462], [407, 434]], parts: ['alb'] },
  { text: 'Ingress', at: [668, 412], parts: ['ingress'] },
  { text: { key: 'controlPlane' }, at: [922, 316], parts: ['control'] },
  { text: 'Service', at: [830, 542], parts: ['service'], onCluster: true },
  { text: 'TLS', at: [235, 652], leader: [[262, 646], [290, 662]], parts: ['tls'] },
  { text: 'HPA', at: [250, 880], leader: [[286, 871], [398, 816]], parts: ['hpa'] },
  { text: 'ReplicaSet', at: [648, 642], parts: ['replica'], onCluster: true },
  { text: 'ConfigMap', at: [480, 1016], leader: [[560, 1004], [624, 944]], parts: ['configmap'] },
  { text: 'Secrets', at: [1020, 421], parts: ['secrets'], onCluster: true, tight: true },
  { text: 'Pods', at: [1424, 612], leader: [[1383, 602], [1350, 588]], parts: ['nodeA', 'nodeB', 'nodeC'], onCluster: true, tight: true },
  { text: { key: 'nodes' }, at: [806, 946], leader: [[807, 916], [812, 899]], parts: ['nodeA', 'nodeB', 'nodeC'], onCluster: true, tight: true },
  { text: 'IAM', at: [1288, 135], leader: [[1253, 133], [1225, 158]], parts: ['iam'] },
  { text: 'ECR', at: [1448, 200], leader: [[1417, 206], [1392, 251]], parts: ['ecr'], tight: true },
  { text: 'S3', at: [1628, 313], leader: [[1604, 308], [1568, 336]], parts: ['s3'] },
  { text: 'RDS', at: [1833, 417], leader: [[1798, 412], [1764, 433]], parts: ['rds'] },
  { text: 'SQS', at: [1772, 917], leader: [[1737, 904], [1703, 879]], parts: ['sqs'] },
  { text: { key: 'topics' }, at: [1462, 1030], leader: [[1371, 1014], [1312, 972]], parts: ['topic1', 'topic2', 'topic3'] },
  { text: { key: 'brokers' }, at: [1610, 962], leader: [[1512, 946], [1470, 894]], parts: ['broker1', 'broker2', 'broker3'] },
  { text: 'VPC', at: [150, 824], leader: [[180, 812], [214, 789]], parts: ['nodeA', 'nodeB', 'nodeC'] },
  { text: { key: 'cluster' }, at: [315, 942], leader: [[400, 926], [446, 880]], parts: ['nodeA', 'nodeB', 'nodeC'] },
];

/** AWS prints its letters white on dark: where that picture lies. */
export const LETTERS = { left: 524, top: 119.5, width: 254, height: 100 };

/*
 * Where the gopher and the puppy run. These are places on the ground: the first number runs down to the right, the
 * second up to the right (onGround in utils/cablePath.ts turns them into px).
 */

/** Their round, in corners: past the control plane, behind the nodes, along Kafka and back in through the ingress. */
export const RUN: readonly Point[] = [
  [745, -448], [745, -150], [895, -150], [895, -50], [1065, -50], [1065, 155], [1335, 155], [1335, -448],
];

/** The platform of the cluster. They hop where they cross its edge. */
export const PLATFORM = { along: [787, 1285], across: [-555, 192] } as const;

/** What they can disappear behind: the ground each part takes up, from its middle to its sides. */
export interface Occluder {
  outline: string;
  middle: Point;
  half: Point;
}

const NODE: Point = [70, 70];
const TOPIC: Point = [20, 116];
const BROKER: Point = [22, 22];

export const OCCLUDERS: readonly Occluder[] = [
  { outline: OUTLINES.tls, middle: [835, -510], half: [33, 33] },
  { outline: OUTLINES.hpa, middle: [955, -510], half: [33, 33] },
  { outline: OUTLINES.configmap, middle: [1185, -510], half: [33, 33] },
  { outline: OUTLINES.replica, middle: [955, -350], half: [35, 35] },
  { outline: OUTLINES.service, middle: [955, -150], half: [28, 28] },
  { outline: OUTLINES.control, middle: [835, 50], half: [42, 42] },
  { outline: OUTLINES.secrets, middle: [955, 166], half: [22, 22] },
  { outline: OUTLINES.nodeA, middle: [1185, -350], half: NODE },
  { outline: OUTLINES.nodeB, middle: [1185, -150], half: NODE },
  { outline: OUTLINES.nodeC, middle: [1185, 50], half: NODE },
  { outline: OUTLINES.topic1, middle: [1400, -290], half: TOPIC },
  { outline: OUTLINES.topic2, middle: [1460, -290], half: TOPIC },
  { outline: OUTLINES.topic3, middle: [1520, -290], half: TOPIC },
  { outline: OUTLINES.broker1, middle: [1400, -68], half: BROKER },
  { outline: OUTLINES.broker2, middle: [1460, -68], half: BROKER },
  { outline: OUTLINES.broker3, middle: [1520, -68], half: BROKER },
  // They run through the gate of the ingress: behind its near post, and in front of the rest once they are through
  { outline: 'M624 492L645.5 478.5L671 490V563L650 575H645.5L624.5 563Z', middle: [835, -195], half: [18, 18] },
  { outline: OUTLINES.ingress, middle: [835, -105], half: [4, 200] },
];
