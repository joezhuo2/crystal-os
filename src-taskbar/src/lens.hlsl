static const float REACH = 1.18;
static const float SPLIT = 0.03;
static const float CLEAR = 0.8;
static const float FROST_LIFT = 0.004;
static const float VEIL = 0.36;
static const float GRAIN = 0.05;

Texture2D scene : register(t0);
SamplerState near_by : register(s0);

cbuffer Shape : register(b0) {
  float2 mid;
  float2 halves;
  float2 size;
  float radius;
  float tall;
  float fade;
  float card;
  float dark;
  float most;
  float fuzz;
  float3 unused;
};

float4 cover(uint i : SV_VertexID) : SV_Position {
  float2 p = float2((i << 1) & 2, i & 2);
  return float4(p * float2(2, -2) + float2(-1, 1), 0, 1);
}

float3 decoded(float3 c) {
  return c <= 0.04045 ? c / 12.92 : pow(abs(c + 0.055) / 1.055, 2.4);
}

float3 encoded(float3 c) {
  c = saturate(c);
  return c <= 0.0031308 ? c * 12.92 : 1.055 * pow(abs(c), 1 / 2.4) - 0.055;
}

float light(float3 c) {
  return dot(c, float3(0.2126, 0.7152, 0.0722));
}

float3 seen(float2 p) {
  return decoded(scene.SampleLevel(near_by, p / size, 0).rgb);
}

float3 soft_seen(float2 p) {
  float3 sum = 0;
  [unroll] for (int y = -2; y <= 2; y++) {
    [unroll] for (int x = -2; x <= 2; x++) {
      sum += seen(p + float2(x, y) * 4);
    }
  }
  return sum / 25;
}

float edge(float2 p) {
  float2 c = abs(p) - halves + radius;
  return length(max(c, 0)) + min(max(c.x, c.y), 0) - radius;
}

float bend(float d) {
  return 1 - 0.93 / (1 + exp(min(1.7 * (d / tall + 0.035) / 0.145, 40)));
}

float2 folded(float2 p) {
  float2 span = halves * 4;
  float2 t = p + halves;
  float2 w = t - span * floor(t / span);
  return halves - abs(w - halves * 2);
}

float2 outward(float2 p) {
  float2 c = abs(p) - halves + radius;
  float2 o = min(c.x, c.y) > 0 ? c / max(length(c), 0.001) : c.x > c.y ? float2(1, 0) : float2(0, 1);
  return o * (p < 0 ? -1.0 : 1.0);
}

float3 frost(float3 c) {
  float l = light(c);
  float to = FROST_LIFT + (most - FROST_LIFT) * (1 - exp(-l / most));
  return l > 0.0005 ? c * to / l : to.xxx;
}

float grain(uint2 at) {
  uint n = (at.x * 0x9e3779b1u) ^ (at.y * 0x85ebca77u);
  n = (n ^ (n >> 15)) * 0xc2b2ae3du;
  return (n >> 16) / 65535.0 - 0.5;
}

float4 glass(float4 at : SV_Position) : SV_Target {
  float2 p = at.xy - halves;
  float d = edge(p);
  float3 soft = soft_seen(mid + p);
  float3 bare = soft;
  float rim = 0;
  if (card < 0.5 || d >= -fade) {
    bare = 0;
    [unroll] for (int i = 0; i < 4; i++) {
      float2 a = p + float2(i & 1 ? 0.25 : -0.25, i & 2 ? 0.25 : -0.25);
      float2 o = card > 0.5 ? outward(a) : a / halves;
      float k = bend(edge(a)) * REACH * tall;
      [unroll] for (int c = 0; c < 3; c++) {
        bare[c] += seen(mid + folded(a + o * k * (1 - SPLIT * c)))[c] / 4;
      }
    }
    rim = card > 0.5 ? pow(saturate(1 - smoothstep(0, 1, -d / fade)), 1.5) : smoothstep(0.12, 0.6, bend(d));
  }
  float top = saturate(0.5 - p.y / halves.y * 0.5);
  float lit = smoothstep(0.01, 0.3, light(soft));
  float hair = saturate(d + 1.5);
  float by = d / (0.16 * tall);
  float ring = hair * lerp(0.01, 0.022, top) * (1 + lit) + 0.022 * exp(-min(by * by, 40)) * lit;
  float speck = 1 + grain((uint2)at.xy) * GRAIN * (1 - rim) * (dark > 0.5 ? 1 : 0.25);
  float3 paper = lerp(seen(mid + p), soft, rim < 0.995 ? fuzz : 1);
  float base = lerp(VEIL, 0.08, rim);
  float3 night = lerp(frost(paper) * speck, bare * CLEAR, rim);
  float3 day = (base + lerp(paper, bare, rim) * (1 - base)) * speck;
  return float4(encoded(lerp(dark > 0.5 ? night : day, 1, ring)), 1);
}
