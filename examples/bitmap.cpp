#include <bit>
#include <cstdint>
#include <cstdio>

using Word = std::uint32_t;

constexpr Word valid(unsigned n) {
    return n == 32 ? ~Word{0} : (Word{1} << n) - 1;
}

unsigned swar(Word x) {
    x -= (x >> 1) & 0x55555555u;
    x = (x & 0x33333333u) + ((x >> 2) & 0x33333333u);
    x = (x + (x >> 4)) & 0x0f0f0f0fu;
    x += x >> 8;
    x += x >> 16;
    return x & 63u;
}

extern "C" unsigned next_id(Word x) {
    return std::countr_zero(x);
}

int main() {
    constexpr unsigned n = 70;
    constexpr unsigned words = n / 32 + (n % 32 != 0);
    Word busy[words] = {~Word{0}, 0x7fffffffu, 0x37u};
    Word down[words] = {0, 0, 0x08u};
    unsigned count = 0, visited = 0;
    for (unsigned j = 0; j < words; ++j) {
        unsigned left = n - 32 * j;
        Word mask = valid(left < 32 ? left : 32);
        Word free = ~(busy[j] | down[j]) & mask;
        count += swar(free);
        if (swar(free) != unsigned(std::popcount(free))) return 1;
        while (free) {
            unsigned id = 32 * j + next_id(free);
            if (id >= n || id != 63) return 2;
            std::printf("ready=%u\n", id);
            ++visited;
            free &= free - 1;
        }
    }
    if (count != 1 || visited != count || next_id(0) != 32) return 3;
    for (Word x = 0; x < 65536; ++x) {
        Word y = x | (x << 16);
        if (swar(y) != 2u * std::popcount(x)) return 4;
    }
    std::printf("total=%u patterns=65536 PASS\n", count);
}
