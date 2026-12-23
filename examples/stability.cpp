#include <cfenv>
#include <cstdio>
#include <cstring>
#include <limits>

static_assert(std::numeric_limits<float>::is_iec559 && std::numeric_limits<float>::digits == 24);
static_assert(std::numeric_limits<double>::is_iec559 && std::numeric_limits<double>::digits == 53);

extern "C" void kahan_step(float* s, float* c, float x) {
    float y = x - *c;
    float t = *s + y;
    *c = (t - *s) - y;
    *s = t;
}

struct Sums {
    float serial = 0, kahan = 0, c = 0;
    double wide = 0;
    float slot[32]{};
    unsigned count = 0;

    void push(float x) {
        serial += x;
        kahan_step(&kahan, &c, x);
        wide += double(x);
        unsigned bits = count, level = 0;
        while (bits & 1u) {
            x = slot[level] + x;
            bits >>= 1;
            ++level;
        }
        slot[level] = x;
        ++count;
    }

    float pairwise() const {
        float tail = 0;
        unsigned level = 0;
        for (unsigned bits = count; bits; bits >>= 1) {
            if (bits & 1u) tail = slot[level] + tail;
            ++level;
        }
        return tail;
    }
};

bool repeat(float x, unsigned n, double ideal) {
    Sums a;
    for (unsigned i = 0; i < n; ++i) a.push(x);
    double stored = double(x) * n;
    std::printf("n=%u x=%.9g ideal=%.17g stored=%.17g\n", n, x, ideal, stored);
    std::printf("serial=%.9g pair=%.9g kahan=%.9g wide=%.17g\n",
                a.serial, a.pairwise(), a.kahan, a.wide);
    return a.wide == stored && a.kahan == float(stored)
        && a.pairwise() == float(stored)
        && a.serial == (x == 1.0f ? 16777216.0f : 2097152.0f);
}

int main(int argc, char** argv) {
    if (std::fegetround() != FE_TONEAREST) return 2;
    if (argc > 2 || (argc == 2 && std::strcmp(argv[1], "--full"))) return 2;
    for (int e = 24; e <= 25; ++e) {
        float big = float(1u << e);
        Sums a;
        float data[] = {big, 1, -big, 1};
        for (float x : data) a.push(x);
        std::printf("e=%d serial=%.0f pair=%.0f kahan=%.0f wide=%.0f\n",
                    e, a.serial, a.pairwise(), a.kahan, a.wide);
        float expected = e == 24 ? 2.0f : 1.0f;
        if (a.serial != 1 || a.pairwise() != expected - 1 ||
            a.kahan != expected || a.wide != 2) return 1;
    }
    Sums odd;
    for (unsigned i = 0; i < 1025; ++i) {
        if (odd.pairwise() != float(i)) return 1;
        odd.push(1);
    }
    if (argc == 2) {
        if (!repeat(1.0f, 100000000, 100000000)) return 1;
        if (!repeat(0.1f, 100000000, 10000000)) return 1;
    }
    std::puts("PASS");
}
