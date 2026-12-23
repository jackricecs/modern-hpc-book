#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <errno.h>

using U = uint32_t;
struct Bit { U sum, carry; };
struct Word { U bits, cf, of; };

// Inputs and outputs of each wire are either 0 or 1.
constexpr Bit full(U a, U b, U c) {
    U p = a ^ b, g = a & b;
    return {p ^ c, g | (p & c)};
}

template<unsigned N>
constexpr Word ripple(U a, U b) {
    static_assert(N >= 1 && N <= 32);
    U s = 0, c = 0, before = 0;
    for (unsigned i = 0; i < N; ++i) {
        before = c;
        Bit r = full((a >> i) & 1u, (b >> i) & 1u, c);
        s |= r.sum << i;
        c = r.carry;
    }
    return {s, c, before ^ c};
}

// A wider signed type represents every N-bit operand and their exact sum.
template<unsigned N>
constexpr int64_t decode(U u) {
    int64_t m = int64_t{1} << N;
    return int64_t(u) - ((u >> (N - 1)) ? m : 0);
}

template<unsigned N>
bool check(U a, U b, bool show = false) {
    Word w = ripple<N>(a, b);
    int64_t m = int64_t{1} << N;
    int64_t u = int64_t(a) + b;
    int64_t z = decode<N>(a) + decode<N>(b);
    bool ok = w.bits == u % m && w.cf == (u >= m)
           && w.of == (z < -m/2 || z >= m/2);
    if (show || !ok)
        printf("n=%u  %llu + %llu -> %llu  signed=%lld  CF=%u OF=%u  %s\n",
               N, (unsigned long long)a, (unsigned long long)b,
               (unsigned long long)w.bits, (long long)decode<N>(w.bits),
               unsigned(w.cf), unsigned(w.of), ok ? "OK" : "FAIL");
    return ok;
}

bool parse(const char* s, U& out) {
    if (!*s) return false;
    for (const char* p=s; *p; ++p)
        if (*p<'0' || *p>'9') return false;
    errno = 0;
    unsigned long long v = strtoull(s, nullptr, 10);
    if (errno || v > UINT32_MAX) return false;
    out = U(v);
    return true;
}

// The native operation is deliberately separate so it is easy to disassemble.
extern "C" U add_native(U a, U b) { return a + b; }

int main(int argc, char** argv) {
    if (argc != 1) {
        U a, b;
        if (argc != 3 || !parse(argv[1], a) || !parse(argv[2], b)) {
            fputs("usage: adder [A B]  (decimal, 0..4294967295)\n", stderr);
            return 2;
        }
        return check<32>(a, b, true) ? 0 : 1;
    }
    if (!check<8>(127,1,true) || !check<8>(255,1,true)
        || !check<8>(128,128,true) || !check<32>(2147483647u,1,true)
        || !check<32>(UINT32_MAX,1,true)) return 1;

    for (U a=0; a<256; ++a)
        for (U b=0; b<256; ++b)
            if (!check<8>(a,b)) return 1;
    puts("PASS  all 65536 pairs (8-bit)");

    U edges[] = {0,1,2,0x7ffffffe,0x7fffffff,0x80000000,0xfffffffe,UINT32_MAX};
    for (U a : edges) for (U b : edges)
        if (!check<32>(a,b)) return 1;
    puts("PASS  64 boundary pairs (32-bit)");

    U state = 42;
    auto next = [&]() {
        state = U(uint64_t(state)*1664525u + 1013904223u);
        return state;
    };
    for (U i=0; i<100000; ++i) {
        U a = next();
        U b = next();
        if (!check<32>(a,b)) return 1;
    }
    puts("PASS  100000 deterministic pairs (32-bit, seed=42)");
    auto t = uint8_t(255) + uint8_t(1);
    printf("promoted=%d  narrowed=%u\n", t, unsigned(uint8_t(t)));
}
