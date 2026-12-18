import unittest
from audit import rewalk,diagnosis,select,seal
class Checks(unittest.TestCase):
 def test_seam(self):
    p=[dict(pts=[[0,0],[200,0],[200,90],[0,90]],edges={'w':[0,1],'h':[3,4]})]
    s=[dict(name='demo',left=[[0,'w']],right=[[0,'h']],ease=110)]
    self.assertTrue(next(rewalk(p,s))['passed'])
    p[0]['pts'][1][0]+=3
    self.assertFalse(next(rewalk(p,s))['passed'])
 def test_whole(self):
    x=dict(p=0,r=0,w=-5,h=5,d=3,valid=True,qty=True,detail=True)
    self.assertTrue(diagnosis([x],1,1)['whole'])
    self.assertFalse(diagnosis([x,dict(p=-1,r=1)],1,2)['whole'])
    self.assertFalse(diagnosis([dict(x,detail=False)],1,1)['whole'])
    with self.assertRaises(ValueError):diagnosis([x,x],2,2)
 def test_fold(self):
    def score(c,k,others):
        self.assertNotIn(k,others)
        return abs(k-c)
    w,h=select([1,4],[0,1,3,2],score,lambda c:c<3)
    self.assertEqual(w[0],1)
    self.assertEqual(h,seal(w))
if __name__=='__main__':unittest.main()
