static_assert(sizeof(unsigned) == 4);
extern "C" unsigned score_step(unsigned sum, const unsigned* x, unsigned w) {
    return sum + x[2] * w;
}
