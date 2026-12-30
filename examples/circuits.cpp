#include <cstdio>
#include <initializer_list>

static_assert(sizeof(int) >= 4);

unsigned prefix(unsigned a, unsigned b, unsigned cin) {
    unsigned g = a & b, p = a ^ b;
    for (unsigned d : {1u, 2u, 4u}) {
        g = (g | (p & (g << d))) & 255u;
        p &= (p << d) | ((1u << d) - 1u);
    }
    const unsigned carries = g | (cin ? p : 0u);
    return (a ^ b) ^ ((carries << 1) | cin);
}

struct Pair { unsigned sum, carry; };

Pair compress(unsigned x, unsigned y, unsigned z) {
    const unsigned majority = (x & y) | ((x ^ y) & z);
    return {x ^ y ^ z, (majority << 1) & 65535u};
}

int booth(int a, int b) {
    constexpr int digit[] = {0, 1, 1, 2, -2, -1, -1, 0};
    const unsigned bits = (static_cast<unsigned>(b) & 255u) << 1;
    unsigned row[4];
    for (int j = 0; j < 4; ++j) {
        const unsigned index = (bits >> (2*j)) & 7u;
        const int term = a * digit[index] * (1 << (2*j));
        row[j] = static_cast<unsigned>(term) & 65535u;
    }
    const Pair u = compress(row[0], row[1], row[2]);
    const Pair v = compress(u.sum, u.carry, row[3]);
    const int word = static_cast<int>((v.sum + v.carry) & 65535u);
    return word < 32768 ? word : word - 65536;
}

int main() {
    for (unsigned a = 0; a < 256; ++a)
        for (unsigned b = 0; b < 256; ++b)
            for (unsigned c = 0; c < 2; ++c)
                if (prefix(a,b,c) != a+b+c) return 1;
    for (int a = -128; a < 128; ++a)
        for (int b = -128; b < 128; ++b)
            if (booth(a,b) != a*b) return 1;
    std::printf("127+1=%u  255+0+1=%u\n", prefix(127,1,0), prefix(255,0,1));
    std::printf("10*12=%d  -128*(-128)=%d\n", booth(10,12), booth(-128,-128));
    std::puts("PASS 131072 sums, 65536 products");
}
