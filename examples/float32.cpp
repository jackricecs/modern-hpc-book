#include <bit>
#include <charconv>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <initializer_list>
#include <limits>
#include <string_view>

using U = std::uint32_t;
using Wide = std::uint64_t;
using F = std::numeric_limits<float>;
using D = std::numeric_limits<double>;
static_assert(F::is_iec559 && F::digits == 24 && D::is_iec559 && D::digits == 53);
static_assert(std::bit_cast<U>(1.0f) == 0x3f800000);
static_assert(std::bit_cast<Wide>(1.0) == 0x3ff0000000000000ULL);

constexpr U sign = 0x80000000, inf = 0x7f800000, unit = 1u << 23;
struct Fields {
    U s, E, f;
    const char* kind() const {
        if (E == 255) return f ? "NaN" : "infinity";
        if (E == 0) return f ? "subnormal" : "zero";
        return "normal";
    }
};

Fields split(U w) {
    return {w >> 31, (w >> 23) & 255, w & (unit - 1)};
}

double decode(U w) {
    auto [s, E, f] = split(w);
    double x;
    if (E == 255) x = f ? D::quiet_NaN() : D::infinity();
    else if (E == 0) x = std::ldexp(double(f), -149);
    else x = std::ldexp(double(unit + f), int(E) - 150);
    return s ? -x : x;
}

// Round magnitude to nearest, ties to even. Here 29 <= k <= 53.
U round_shift(Wide m, int k) {
    U q = U(m >> k);
    Wide half = Wide{1} << (k - 1);
    Wide r = m & (2 * half - 1);
    return q + (r > half || (r == half && (q & 1)));
}

// Software binary64 -> binary32. Map NaNs to one quiet payload per sign.
U encode(double x) {
    Wide w = std::bit_cast<Wide>(x);
    U s = U(w >> 63) << 31;
    int e = int((w >> 52) & 2047) - 1023;
    Wide f = w & ((Wide{1} << 52) - 1);
    if (e == 1024) return s | (f ? 0x7fc00000u : inf);
    if (e > 127) return s | inf;
    if (e < -150) return s;
    Wide m = (Wide{1} << 52) + f;
    if (e < -126) return s | round_shift(m, -97 - e);
    return s | ((U(e + 126) << 23) + round_shift(m, 29));
}

extern "C" float separate(float a, float b, float c) {
    float product = a * b;  // Compile with -ffp-contract=off or /fp:strict.
    return product + c;
}
extern "C" float fused(float a, float b, float c) {
    return std::fma(a, b, c);
}

void show(U w) {
    Fields t = split(w);
    std::printf("%08x  s=%u E=%3u f=%06x  %-9s",
                unsigned(w), unsigned(t.s), unsigned(t.E), unsigned(t.f), t.kind());
    if (t.E == 255 && t.f) std::puts(" payload in raw word");
    else std::printf(" %.17g\n", decode(w));
}

bool verify(U w) {
    double x = decode(w);
    float native = std::bit_cast<float>(w);
    if ((w & ~sign) > inf) return std::isnan(x) && std::isnan(native);
    if (x != native || std::signbit(x) != std::signbit(native) || encode(x) != w)
        return false;
    U a = w & ~sign;
    if (a >= inf - 1) return true;
    // Adjacent magnitudes, exact midpoint and both of its binary64 neighbors.
    double mid = (decode(a) + decode(a + 1)) / 2;
    U s = w & sign;
    for (double y : {std::nextafter(mid, 0.0), mid, std::nextafter(mid, D::infinity())}) {
        U expected = s | (a + (y > mid || (y == mid && (a & 1))));
        double z = s ? -y : y;
        if (encode(z) != expected || std::bit_cast<U>(float(z)) != expected) return false;
    }
    return true;
}

int main(int argc, char** argv) {
    if (argc != 1) {
        std::string_view t(argv[1]);
        U w{};
        if (argc != 2 || t.size() != 8 ||
            std::from_chars(t.data(), t.data()+8, w, 16).ptr != t.data()+8) {
            std::fputs("usage: float32 [8 hex digits]\n", stderr);
            return 2;
        }
        show(w);
        return verify(w) ? 0 : 1;
    }
    for (U w : {0x80000000u, 1u, 0x007fffffu, 0x00800000u, 0x3dcccccdu,
                0x3f800000u, 0x4b800000u, 0x7f7fffffu, inf, 0x7fc00001u}) {
        show(w);
        if (!verify(w)) return 1;
    }
    U state = 0x754;
    for (U i = 0; i < 100000; ++i) {
        state = state * 1664525u + 1013904223u;
        if (!verify(state)) { show(state); return 1; }
    }
    double limit = 0x1.ffffffp127;
    if (encode(std::nextafter(limit, 0.0)) != inf - 1 || encode(limit) != inf ||
        encode(-limit) != (sign | inf) || encode(-0x1p-150) != sign ||
        encode(D::denorm_min()) != 0 || encode(0.1) != 0x3dcccccdu ||
        encode(D::quiet_NaN()) != 0x7fc00000u) return 1;
    volatile float base = 0x1p24f, d = 0x1p-23f;
    float a = 1 + d, b = 1 - d;
    float p = separate(a, b, -1), q = fused(a, b, -1);
    std::printf("2^24 + 1 = %.0f   2^24 + 3 = %.0f\n", base + 1, base + 3);
    std::printf("separate = %.17g   fused = %.17g\n", p, q);
    if (base + 1 != base || base + 3 != base + 4 || p != 0 || q != -0x1p-46f)
        return 1;
    std::puts("PASS edges and 100000 samples (seed 0x754)");
}
