// Tordo C: subfusil ficticio de los guardias.
#pragma once
#include "arma.h"
static R armazon2(V p) { return armazon(p, true); }
static R tordo(V p) { return {largo(p)-10, 0}; }
