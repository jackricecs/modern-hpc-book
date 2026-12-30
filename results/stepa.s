score_step:
    ldr w8, [x1, #8]
    madd w0, w8, w2, w0
    ret
