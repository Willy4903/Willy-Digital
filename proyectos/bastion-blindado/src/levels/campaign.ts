/**
 * Campaña original de Bastión Blindado: 35 fases en 5 regiones.
 * Leyenda: . libre, B adobe, S acero, W agua, I hielo, V vegetación,
 * n adobe solo en la mitad superior, u solo en la inferior.
 * Filas de 9 caracteres se reflejan alrededor de la columna central.
 */
import type { LevelDef } from '../types';

function lv(region: number, name: string, enemies: LevelDef['enemies'], map: string): LevelDef {
  return { region, name, enemies, rows: map.trim().split(/\s+/) };
}

export const CAMPAIGN: LevelDef[] = [
  // Costa
  lv(0, 'Muelle Norte', [16, 2, 0, 0], `
    ......... .B.B.BB.. .B.B.BB.. .B.B..... .....BB.B .BBB....B ......B..
    B..BB.B.. BB....B.. ....B.... .B..B.BBB .B....... .........`),
  lv(0, 'Dunas Gemelas', [14, 4, 0, 0], `
    ......... ..BB..... .BBBB..B. BB..BB.B. ......... ..S...BBB .........
    VV..BB..B VVV.BB.B. ......... .BB..S.BB .BB...... .........`),
  lv(0, 'Salinas', [13, 4, 2, 0], `
    ......... .II..B.B. IIII.B.B. .II...... ....BB..S BBB.BB..S .........
    .B.III.BB .B.III... .B....B.. ...BB.B.. .B....... .........`),
  lv(0, 'Acantilado', [12, 5, 2, 0], `
    ......... .BBB.S... ......... WWW..BB.. WWW..BB.. ......... .BB.WW..B
    .BB.WW..B ......... S..BB..B. ..B.....B ..B..B... .........`),
  lv(0, 'Caleta', [12, 4, 4, 0], `
    ......... .B.....B. .B.VVV.B. .B.VVV... ....B..BB WW.....S. WWWW.B...
    ......B.B .BB.B.... .B..B.BB. .B.....BB .....B... .........`),
  lv(0, 'Faro Viejo', [12, 4, 2, 2], `
    ......... ..B.B.B.. ..B.B.B.. S....BBB. ......... .BBBSS... .....S..B
    VV.....BB VV.BB.... ...B..B.. .B...BB.B .B....... .........`),
  lv(0, 'Oasis', [10, 6, 2, 2], `
    ......... .BB..B... .B..VVV.. ...VVWW.B ..VVWWW.. S.VWWW..B ..VVWW...
    ...VVV.BB .B....... .BBB.S.B. ......... ..B..B... .........`),
  // Sierra
  lv(1, 'Andenes', [12, 4, 4, 0], `
    ......... BBBBB.BB. ......... .BBBBB.BB ......... BB.BBBBB. .........
    .BB.SS.BB ......... BBB..BBB. ........B .BB...... .........`),
  lv(1, 'Quebrada', [10, 6, 4, 0], `
    ......... .BB..S... .BB..S.BB ....BB.BB SS..BB... ......... WW.WW..B.
    ......BB. .BBB..... .B...S.B. .B.B...BB ...B..... .........`),
  lv(1, 'Puente de Piedra', [10, 6, 2, 2], `
    ......... .B.BB.B.. .B.BB.B.. ....S.... BB..S..BB ........B WWW.WWWW.
    ......... .BS.BB.S. .B..BB... .B.....BB ......... .........`),
  lv(1, 'Mirador', [10, 4, 4, 2], `
    ......... ...BBB... .S.B.B.S. ...B.B... BB.....BB .B.SBS... .B..B..B.
    ....B..BB VVV...... VVV.BBB.. ..B.....B ..B..S... .........`),
  lv(1, 'Cantera', [8, 6, 4, 2], `
    ......... BBSBB.BB. BBBBB.SB. SB....BB. ...BBB... .BBBSBB.. .BSB..B.B
    .BBB..BBB ....B.... BB.BB.BB. .B......B ...BB.... .........`),
  lv(1, 'Laguna Alta', [8, 6, 4, 2], `
    ......... .BB.BB... .B.....B. ...WWWWB. .B.WIIW.. .B.WII..B ...W.WWW.
    BB......B .BB.BBS.. ......B.. .S.BB.BBB ...B..... .........`),
  lv(1, 'Apacheta', [8, 4, 6, 2], `
    ......... .B..S..B. .BB.B.BB. ..B.B.B.. S...B.... ..BBSBB.B BB..B..BB
    ....B.... .SB...BS. ..BB.BB.. .......BB .B....... .........`),
  // Selva
  lv(2, 'Manglar', [10, 6, 4, 0], `
    ......... .VV..B... VVVV.B.VV VV.....VV ..BBWW.V. ..B.WW... VV......B
    VVVV.BB.B .VV..BB.. ...VV.... .B.VVV.BB .B....... .........`),
  lv(2, 'Cocha', [8, 8, 2, 2], `
    ......... .B.VV.BB. .B.VV.... ....WWW.. VV.WWWWW. VV.WW.... BB.WW.VVB
    ...WWWVVB .B.....B. .BBB.B... VVV..B.SB VV....... .........`),
  lv(2, 'Trocha', [8, 6, 4, 2], `
    ......... VVV.BVVV. VVV.BVVV. BB..B...B .....BB.. .VVSVV.BB .VV.VV...
    .BB.BB.VV ......VVV SS.B..VV. ...B.B..B .VV...... .........`),
  lv(2, 'Copa Verde', [8, 6, 4, 2], `
    ......... .VVVVVVV. VVBVVVBVV VVBVSVBVV VVVVVVVVV .VV.BB.VB ....BB...
    BB.VVVV.B .B.VSSV.. .B.VVVV.. ...VVVVBB ......... .........`),
  lv(2, 'Rápidos', [8, 6, 4, 2], `
    ......... .BB...B.. WWWW.WWWW ......... .VBB.BBV. .VB...BVB WW.WWW.WW
    ........B .BB.V.BB. .S..V..S. WWW.B...B ......... .........`),
  lv(2, 'Claro Oculto', [6, 8, 4, 2], `
    ......... VVVVVB.B. VVVVVB.B. VV....... VV.BBBBB. VV.B....B VV.B.SS..
    VV.B..... VV.BBB.BB VVVV..... .VVV.BB.B ..V...... .........`),
  lv(2, 'Aguajal', [6, 8, 4, 4], `
    ......... .W.VV.W.. .W.VV.W.B .B....... .BWW.BBWW ...W..V.. VV.W..VS.
    VV...WW.. .BB..W..B ....V...B .WW.V.BB. ......... .........`),
  // Nevados
  lv(3, 'Glaciar', [10, 4, 4, 4], `
    ......... .IIIIIII. IIBBIBBII IIBBIBBII IIIIIIIII ..S...S.B IIIIIIIII
    IIBB.BBIB IIBB.BBII IIIIIIII. .B.....BB .B....... .........`),
  lv(3, 'Grieta', [8, 6, 4, 4], `
    ......... .BB.W.BB. .BB.W.BB. ....W.... SS..W.... II......S IIIWWW...
    II....BB. ...BB.BB. .B.BB.... .B....WW. ......... .........`),
  lv(3, 'Escarcha', [8, 6, 4, 4], `
    ......... .B.I.B.I. .B.I.B.I. IIIIIIIII .S..B..S. IIIIIIIIB .B.I.B.I.
    .B.I.B.IB IIIIIIIII .BB...BB. .B..S..BB ......... .........`),
  lv(3, 'Paso Blanco', [8, 6, 6, 2], `
    ......... SSS..BB.. ....IIBB. .BBIII... .BBII..SS ...II.... SS.II.BBB
    ...II.... .B.IIBB.S .B.II.... ...IIBBB. .B....... .........`),
  lv(3, 'Espejo Helado', [6, 8, 6, 2], `
    ......... .B..B..B. ..IIIIIII .SIIIIIII ..IIWWIII BBIIWWIIB ..IIIIIII
    .SIIIIIIB ..IIIII.. .B....... .BBB.BB.B ......... .........`),
  lv(3, 'Ventisca', [6, 8, 4, 4], `
    ......... IVI.B.IVI VIV.B.VIV IVI...IVI ..BBSBB.. ........B BSIIVIIS.
    ..IVIVI.. BB.IVI.BB ...S..... .BB...BBB ...II.... .........`),
  lv(3, 'Cumbre', [6, 6, 6, 4], `
    ......... .....S... ...SBBB.. ..SBBIBB. .SBBIIIBB .BBIIWIIB ..BBIIIBB
    W..BBIBB. WW..BBB.. WWW...... ......BB. .BB...... .........`),
  // Ciudadela
  lv(4, 'Portón', [8, 6, 4, 4], `
    ......... SS.SSS.S. .......S. .BBBB.... .B..B.BBB .B.SB.B.. ...SB...S
    .BBBBBB.. ........B SS.BB.SSB .......B. .BBB..... .........`),
  lv(4, 'Patio de Armas', [6, 8, 6, 2], `
    ......... .SBBBBBB. .B....... .B.SS.BB. .B.S..... .B...VV.B .BBB.VVS.
    .B...VV.B .B.S..... .B.SS.BB. .B......B .SBB.BB.. .........`),
  lv(4, 'Murallas', [6, 6, 6, 4], `
    ......... BBBBBBBB. SSS..SSS. ......... ..BBBB..B WW......B BBBBBBBB.
    .....S... SS.BB..SS ...BB.... .B....BB. .B....... .........`),
  lv(4, 'Laberinto', [6, 8, 4, 4], `
    ......... .BBBBB.B. .B...B.B. .B.S.B.B. .B.S...B. ...SBBBB. BB.....BS
    .B.BBB.B. .B.B...B. .B.B.S.BB .....S... .BBB..... .........`),
  lv(4, 'Bóveda', [4, 8, 6, 4], `
    ......... .S.S.S.B. .B.B.B.B. .B.B.B.B. ......... SBS.WWWWB .....WII.
    SBS..WIIB ....BWWW. .B.BB.... .B....SBB ...S..... .........`),
  lv(4, 'Torreón', [4, 6, 8, 4], `
    ......... .BB.VVVVV .BS.VSSSV .BB.VSBSV ....VSSSV WW..VVBVB WW.......
    ...BBB.BB .S.B.S... .S.B...B. ...BBB.BB .B....... .........`),
  lv(4, 'Bastión Final', [2, 6, 6, 8], `
    ......... .SB.BSB.. .BB.BBB.S .B..V...B ...SVS.BB WW.VVV... ...SVS.WW
    BB..V.... .BB...SB. S...S.BB. .BS...... .BB..B... .........`),
];
