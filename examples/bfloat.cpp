#include <bit>
#include <cstdint>
#include <cstdio>
#include <limits>

using U = std::uint32_t;
using H = std::uint16_t;
static_assert(sizeof(float) == 4 && std::numeric_limits<float>::is_iec559);

extern "C" U round_high(U bits) {
    U keep = (bits >> 16) & 1u;
    return (bits + 0x7fffu + keep) >> 16;
}

H narrow(float x) {
    U bits = std::bit_cast<U>(x);
    if ((bits & 0x7fffffffu) > 0x7f800000u)
        return H((bits >> 16) | 0x40u);
    return H(round_high(bits));
}

float widen(H h) {
    return std::bit_cast<float>(U(h) << 16);
}

int main() {
    struct Pair { U bits; H expected; };
    constexpr Pair cases[] = {
        {0x3f808000, 0x3f80}, {0x3f818000, 0x3f82},
        {0x3f80ffff, 0x3f81}, {0x80000000, 0x8000},
        {0x00008000, 0x0000}, {0x00008001, 0x0001},
        {0x7f7fffff, 0x7f80}, {0x7f800001, 0x7fc0}
    };
    for (auto [bits, expected] : cases) {
        H h = narrow(std::bit_cast<float>(bits));
        if (h != expected) return 1;
        std::printf("%08X -> %04X\n", unsigned(bits), unsigned(h));
    }
    for (U h = 0; h < 65536; ++h) {
        U expected = (h & 0x7fff) > 0x7f80 ? h | 0x40 : h;
        if (narrow(widen(H(h))) != expected) return 2;
    }
    float direct = 1, master = 1;
    constexpr float delta = 0x1p-12f;
    for (int i = 0; i < 16; ++i) {
        direct = widen(narrow(direct - delta));
        master -= delta;
    }
    float copy = widen(narrow(master));
    std::printf("direct=%.8f master=%.8f copy=%.8f\n", direct, master, copy);
    if (direct != 1 || copy != 255.0f / 256 || master != copy) return 3;
    std::puts("PASS");
}
