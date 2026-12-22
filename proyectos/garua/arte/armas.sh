#!/bin/sh
# Mallas y despliegue de las armas en primera persona. Uso: armas.sh atlas…   Requiere escultor compilado: g++ -O3 -march=native -ffast-math -fopenmp -std=c++17 escultor/escultor.cpp -o /opt/arte/escultor
cd "$(dirname "$0")"; A=/opt/arte/arma; B=/opt/arte/blender/blender
pieza() { /opt/arte/escultor malla $1 $2 $A/$1_hp.bin && node simplifica.mjs $A/$1_hp.bin $A/$1_lp.bin $3; }
uv() { n=$1; shift; $B -b -P uv.py -- $A/uv_$n.npz "$@" 2>&1 | grep -E "^UV|Error"; }
for a in "$@"; do case $a in
  arma) pieza corredera .4 7000; pieza armazon .45 15000; pieza gatillo .3 700; pieza cargador .45 1600; uv arma corredera=1.25 armazon=1 gatillo=.8 cargador=.6;;
  manos) for m in mano_der mano_izq mano_carga; do pieza $m .5 5200; done; uv manos mano_der=1 mano_izq=1 mano_carga=.75;;
  tordo1) pieza tordo_cuerpo .5 15000; pieza tordo_cargador .45 900; pieza tordo_cierre .35 700; pieza tordo_gatillo .3 260; uv tordo1 tordo_cuerpo=1 tordo_cargador=.7 tordo_cierre=1 tordo_gatillo=.8;;
  manost) for m in tordo_der tordo_izq tordo_carga; do pieza $m .5 5000; done; uv manost tordo_der=1 tordo_izq=1.1 tordo_carga=.7;;
  peli) pieza peli_cuerpo .5 14000; pieza peli_bomba .45 2600; pieza peli_gatillo .3 260; pieza cartucho .3 420; uv peli peli_cuerpo=1 peli_bomba=1 peli_gatillo=.8 cartucho=1;;
  manosp) for m in peli_der peli_izq; do pieza $m .5 5000; done; uv manosp peli_der=1 peli_izq=1.1;;
  lapa) pieza lapa .35 4200; uv lapa lapa=1;;
  manosl) pieza lapa_mano .5 5200; uv manosl lapa_mano=1;;
esac; done
