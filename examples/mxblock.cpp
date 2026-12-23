#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>

using Byte = std::uint8_t;
using Row = std::array<float, 32>;
constexpr float grid[] = {0, 0.5f, 1, 1.5f, 2, 3, 4, 6};

Byte encode(float x) {
    float a = std::fabs(x);
    int k = 0;
    while (k < 7) {
        float mid = (grid[k] + grid[k + 1]) / 2;
        if (a < mid || (a == mid && !(k & 1))) break;
        ++k;
    }
    return Byte(k | (std::signbit(x) ? 8 : 0));
}

struct Block {
    Byte exponent;
    Byte packed[16];
};
static_assert(sizeof(Block) == 17);

Block pack(const Row& row) {
    float peak = 0;
    for (float x : row) peak = std::fmax(peak, std::fabs(x));
    int e = peak == 0 ? 0 : std::ilogb(peak) - 2;
    if (e < -127) e = -127;
    Block b{};
    b.exponent = Byte(e + 127);
    for (int i = 0; i < 32; ++i) {
        Byte q = encode(std::ldexp(row[i], -e));
        b.packed[i / 2] |= Byte(q << (4 * (i % 2)));
    }
    return b;
}

float read_at(const Block& b, int i) {
    int q = (b.packed[i / 2] >> (4 * (i % 2))) & 15;
    float v = grid[q & 7];
    return std::ldexp(q & 8 ? -v : v, int(b.exponent) - 127);
}

int main() {
    constexpr float pattern[] = {-1,-0.75f,-0.5f,-0.25f,0.25f,0.5f,0.75f,1};
    double sse = 0;
    for (int j = 0; j < 2; ++j) {
        Row row{};
        for (int i = 0; i < 32; ++i) row[i] = pattern[i % 8];
        if (j == 0) row[0] = 32;
        Block b = pack(row);
        int lost = 0;
        for (int i = 0; i < 32; ++i) {
            float y = read_at(b, i);
            lost += row[i] != 0 && y == 0;
            double d = double(y) - row[i];
            sse += d * d;
        }
        if (lost != (j == 0 ? 31 : 0)) return 1;
        std::printf("block=%d E=%u byte0=%02X lost=%d\n",
                    j, unsigned(b.exponent), unsigned(b.packed[0]), lost);
    }
    std::printf("bytes=%zu rmse=%.8f\n", 2 * sizeof(Block), std::sqrt(sse / 64));
    if (sse != 14 || pack(Row{}).exponent != 127) return 2;
    if (encode(0.25f) != 0 || encode(5) != 6 || encode(7) != 7) return 3;
    std::puts("PASS");
}
